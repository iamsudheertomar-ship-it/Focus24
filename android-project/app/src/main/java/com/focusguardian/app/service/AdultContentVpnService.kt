package com.focusguardian.app.service

import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import com.focusguardian.app.data.filter.AdultContentFilter
import com.focusguardian.app.data.prefs.PreferencesManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.nio.ByteBuffer

/**
 * Local-only DNS filtering VPN using Cloudflare Family DNS (1.1.1.3) for safe upstream
 * resolution (blocks adult content & malware at DNS level) while immediately returning
 * NXDOMAIN locally for Focus Guardian's curated + custom blocklists.
 */
class AdultContentVpnService : VpnService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var vpnInterface: ParcelFileDescriptor? = null
    private var loopJob: Job? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopVpn()
            return START_NOT_STICKY
        }
        startVpn()
        return START_STICKY
    }

    private fun startVpn() {
        if (vpnInterface != null) return
        val builder = Builder()
            .setSession("Focus Guardian Safe DNS")
            .addAddress(VPN_ADDRESS, 32)
            .addDnsServer(FAMILY_DNS_PRIMARY)
            .addDnsServer(FAMILY_DNS_SECONDARY)
            // Route only DNS server traffic through this local filter to preserve battery & speed.
            .addRoute(FAMILY_DNS_PRIMARY, 32)
            .addRoute(FAMILY_DNS_SECONDARY, 32)
            .setBlocking(true)

        vpnInterface = runCatching { builder.establish() }.getOrNull() ?: return
        val fd = vpnInterface!!.fileDescriptor

        loopJob = scope.launch {
            val prefs = PreferencesManager(this@AdultContentVpnService)
            val input = FileInputStream(fd)
            val output = FileOutputStream(fd)
            val packet = ByteBuffer.allocate(32_767)

            while (vpnInterface != null) {
                packet.clear()
                val length = runCatching { input.read(packet.array()) }.getOrDefault(-1)
                if (length <= 0) break

                val customDomains = prefs.prefsFlow.first().customBlockedDomains
                val dnsInfo = parseIpv4UdpDnsQuery(packet.array(), length) ?: continue
                if (AdultContentFilter.isDohCanaryDomain(dnsInfo.domain) ||
                    AdultContentFilter.isBlockedDomain(dnsInfo.domain, customDomains)
                ) {
                    val nxResponse = buildIpv4UdpNxDomain(packet.array(), length, dnsInfo)
                    if (nxResponse != null) {
                        runCatching { output.write(nxResponse) }
                    }
                    continue
                }

                // Forward permitted DNS query safely to Cloudflare Family DNS (1.1.1.3 / 1.0.0.3 fallback).
                val dnsPayload = packet.array().copyOfRange(dnsInfo.udpPayloadOffset, dnsInfo.udpPayloadEnd)
                for (upstreamIp in listOf(FAMILY_DNS_PRIMARY, FAMILY_DNS_SECONDARY)) {
                    val answered = runCatching {
                        DatagramSocket().use { socket ->
                            protect(socket)
                            socket.soTimeout = 2_000
                            val upstream = InetAddress.getByName(upstreamIp)
                            socket.send(DatagramPacket(dnsPayload, dnsPayload.size, upstream, 53))
                            val replyBuf = ByteArray(1500)
                            val replyPacket = DatagramPacket(replyBuf, replyBuf.size)
                            socket.receive(replyPacket)
                            val ipReply = buildIpv4UdpReply(packet.array(), dnsInfo, replyBuf.copyOf(replyPacket.length))
                            output.write(ipReply)
                        }
                        true
                    }.getOrDefault(false)
                    if (answered) break
                }
            }
        }
    }

    private fun stopVpn() {
        loopJob?.cancel()
        loopJob = null
        runCatching { vpnInterface?.close() }
        vpnInterface = null
        stopSelf()
    }

    override fun onDestroy() {
        stopVpn()
        scope.cancel()
        super.onDestroy()
    }

    private data class DnsQueryInfo(
        val domain: String,
        val ipHeaderLen: Int,
        val srcPort: Int,
        val dstPort: Int,
        val udpPayloadOffset: Int,
        val udpPayloadEnd: Int
    )

    private fun parseIpv4UdpDnsQuery(buf: ByteArray, length: Int): DnsQueryInfo? {
        if (length < 28) return null
        val version = (buf[0].toInt() ushr 4) and 0xF
        if (version != 4) return null
        val ihl = (buf[0].toInt() and 0xF) * 4
        if (buf[9].toInt() and 0xFF != 17 || length < ihl + 20) return null
        val srcPort = ((buf[ihl].toInt() and 0xFF) shl 8) or (buf[ihl + 1].toInt() and 0xFF)
        val dstPort = ((buf[ihl + 2].toInt() and 0xFF) shl 8) or (buf[ihl + 3].toInt() and 0xFF)
        if (dstPort != 53) return null
        val udpLen = ((buf[ihl + 4].toInt() and 0xFF) shl 8) or (buf[ihl + 5].toInt() and 0xFF)
        val payloadStart = ihl + 8
        val payloadEnd = minOf(length, ihl + udpLen)
        val qNameStart = payloadStart + 12
        if (qNameStart >= payloadEnd) return null

        val labels = mutableListOf<String>()
        var idx = qNameStart
        while (idx < payloadEnd) {
            val labelLen = buf[idx].toInt() and 0xFF
            if (labelLen == 0) break
            if (idx + 1 + labelLen > payloadEnd) return null
            labels.add(String(buf, idx + 1, labelLen, Charsets.US_ASCII))
            idx += 1 + labelLen
        }
        if (labels.isEmpty()) return null
        return DnsQueryInfo(labels.joinToString("."), ihl, srcPort, dstPort, payloadStart, payloadEnd)
    }

    private fun buildIpv4UdpNxDomain(req: ByteArray, length: Int, info: DnsQueryInfo): ByteArray? {
        if (length < info.udpPayloadOffset + 12) return null
        val dns = req.copyOfRange(info.udpPayloadOffset, info.udpPayloadEnd)
        dns[2] = (dns[2].toInt() or 0x80).toByte() // QR = Response
        dns[3] = ((dns[3].toInt() and 0xF0) or 0x03).toByte() // RCODE = NXDOMAIN
        return buildIpv4UdpReply(req, info, dns)
    }

    private fun buildIpv4UdpReply(req: ByteArray, info: DnsQueryInfo, dnsReply: ByteArray): ByteArray {
        val totalLen = info.ipHeaderLen + 8 + dnsReply.size
        val out = ByteArray(totalLen)
        System.arraycopy(req, 0, out, 0, info.ipHeaderLen)
        // Swap source and destination IPv4 addresses
        System.arraycopy(req, 16, out, 12, 4)
        System.arraycopy(req, 12, out, 16, 4)
        out[2] = ((totalLen ushr 8) and 0xFF).toByte()
        out[3] = (totalLen and 0xFF).toByte()
        out[10] = 0; out[11] = 0
        val checksum = ipv4Checksum(out, info.ipHeaderLen)
        out[10] = ((checksum ushr 8) and 0xFF).toByte()
        out[11] = (checksum and 0xFF).toByte()

        val u = info.ipHeaderLen
        out[u] = ((info.dstPort ushr 8) and 0xFF).toByte()
        out[u + 1] = (info.dstPort and 0xFF).toByte()
        out[u + 2] = ((info.srcPort ushr 8) and 0xFF).toByte()
        out[u + 3] = (info.srcPort and 0xFF).toByte()
        val udpLen = 8 + dnsReply.size
        out[u + 4] = ((udpLen ushr 8) and 0xFF).toByte()
        out[u + 5] = (udpLen and 0xFF).toByte()
        out[u + 6] = 0; out[u + 7] = 0
        System.arraycopy(dnsReply, 0, out, u + 8, dnsReply.size)
        return out
    }

    private fun ipv4Checksum(buf: ByteArray, len: Int): Int {
        var sum = 0
        var i = 0
        while (i < len) {
            sum += ((buf[i].toInt() and 0xFF) shl 8) or (buf[i + 1].toInt() and 0xFF)
            i += 2
        }
        while ((sum ushr 16) != 0) sum = (sum and 0xFFFF) + (sum ushr 16)
        return sum.inv() and 0xFFFF
    }

    companion object {
        const val ACTION_START = "com.focusguardian.app.VPN_START"
        const val ACTION_STOP = "com.focusguardian.app.VPN_STOP"
        private const val VPN_ADDRESS = "10.215.173.1"
        private const val FAMILY_DNS_PRIMARY = "1.1.1.3"
        private const val FAMILY_DNS_SECONDARY = "1.0.0.3"
    }
}
