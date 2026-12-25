package com.focusguardian.app.data.filter

import android.view.accessibility.AccessibilityNodeInfo
import java.util.Locale

/**
 * Curated local domain, TLD, keyword, and Instagram Reels detector used by
 * AdultContentVpnService (DNS level) and FocusMonitorAccessibilityService (UI/browser level).
 */
object AdultContentFilter {

    // Official Firefox DoH canary domain: returning NXDOMAIN tells Firefox to use the
    // local Safe DNS VPN resolver instead of bypassing it with built-in DoH.
    const val FIREFOX_DOH_CANARY_DOMAIN = "use-application-dns.net"

    private val defaultBlockedDomains = setOf(
        "pornhub.com",
        "pornhubpremium.com",
        "xvideos.com",
        "xvideos2.com",
        "xvideos3.com",
        "xnxx.com",
        "xnxx2.com",
        "xnxx3.com",
        "xhamster.com",
        "xhamsterlive.com",
        "xhamster2.com",
        "redtube.com",
        "youporn.com",
        "tube8.com",
        "spankbang.com",
        "eporner.com",
        "chaturbate.com",
        "onlyfans.com",
        "fansly.com",
        "stripchat.com",
        "cam4.com",
        "bongacams.com",
        "livejasmin.com",
        "myfreecams.com",
        "camsoda.com",
        "flirt4free.com",
        "streamate.com",
        "brazzers.com",
        "naughtyamerica.com",
        "realitykings.com",
        "bangbros.com",
        "mofos.com",
        "blacked.com",
        "tushy.com",
        "vixen.com",
        "beeg.com",
        "tnaflix.com",
        "empflix.com",
        "hqporner.com",
        "youjizz.com",
        "jizzbunker.com",
        "txxx.com",
        "upornia.com",
        "hclips.com",
        "vjav.com",
        "javhd.com",
        "javmost.com",
        "missav.com",
        "supjav.com",
        "fapello.com",
        "coomer.su",
        "coomer.party",
        "kemono.su",
        "rule34.xxx",
        "rule34.paheal.net",
        "e-hentai.org",
        "exhentai.org",
        "nhentai.net",
        "hanime.tv",
        "hentaihaven.xxx",
        "hentaigasm.com",
        "motherless.com",
        "imagefap.com",
        "literotica.com",
        "sex.com",
        "porn.com",
        "porntrex.com",
        "sxyprn.com",
        "daftsex.com",
        "ixxx.com",
        "nuvid.com",
        "drtuber.com",
        "pornmd.com",
        "pornone.com",
        "4tube.com",
        "faphouse.com",
        "manyvids.com",
        "clips4sale.com",
        "erome.com",
        "bunkr.sk",
        "bunkr.si",
        "thothub.to",
        "leakedmodels.com",
        "faponic.com",
        "pichunter.com",
        "xbooru.com",
        "gelbooru.com",
        "sankakucomplex.com"
    )

    private val blockedTlds = setOf(
        ".xxx",
        ".porn",
        ".sex",
        ".adult",
        ".cams",
        ".webcam"
    )

    // Longer unambiguous substrings matched anywhere in host/URL/query.
    private val blockedSubstrings = listOf(
        "porn", "hentai", "nsfw", "xvideos", "xnxx", "xhamster",
        "redtube", "youporn", "chaturbate", "stripchat", "bongacams",
        "livejasmin", "myfreecams", "spankbang", "eporner", "camgirl",
        "camsex", "adultvideo", "adultsite", "erotic", "blowjob",
        "handjob", "creampie", "milf", "rule34", "nhentai", "hanime",
        "fapello", "onlyfans", "fansly", "sexvideo", "sexchat", "hotsex",
        "freesex", "nudevideo", "nudegirl", "xxxvideo", "xxxhd", "hdxxx"
    )

    // Short terms matched strictly at word/domain boundaries to avoid false positives
    // (for example "essex", "sussex", "classic", or "assessment").
    private val blockedBoundaryRegex = Regex(
        "(^|[^a-z0-9])(xxx|sex|nude|nudes|nsfw|boobs|pussy|dick|cock|fuck|brazzers|jav|escort|fetish|cam4|beeg|erome|txxx|ixxx)([^a-z0-9]|$)"
    )

    val supportedBrowserPackages = setOf(
        "com.android.chrome",
        "org.mozilla.firefox",
        "org.mozilla.firefox_beta",
        "com.brave.browser",
        "com.microsoft.emmx",
        "com.sec.android.app.sbrowser",
        "com.sec.android.app.sbrowser.beta",
        "com.opera.browser",
        "com.opera.mini.native",
        "com.duckduckgo.mobile.android",
        "com.kiwibrowser.browser",
        "com.vivaldi.browser",
        "com.UCMobile.intl",
        "com.cloudmosa.puffinFree"
    )

    val builtInDomainCount: Int
        get() = defaultBlockedDomains.size

    val builtInTldCount: Int
        get() = blockedTlds.size

    private val instagramReelsViewIds = listOf(
        "com.instagram.android:id/clips_viewer_view_pager",
        "com.instagram.android:id/clips_video_container",
        "com.instagram.android:id/clips_viewer_container",
        "com.instagram.android:id/reel_viewer_root",
        "com.instagram.android:id/clips_viewer_video_layout",
        "com.instagram.android:id/clips_author_info_component"
    )

    private val instagramReelsTabIds = listOf(
        "com.instagram.android:id/clips_tab"
    )

    fun normalizeDomain(raw: String): String? {
        val cleaned = raw.trim()
            .lowercase(Locale.ROOT)
            .removePrefix("https://")
            .removePrefix("http://")
            .substringBefore("/")
            .substringBefore("?")
            .substringBefore("#")
            .substringBefore(":")
            .removePrefix("www.")
            .trim('.')

        if (cleaned.length < 4 || cleaned.length > 253) return null
        val domainRegex = Regex("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$")
        return if (domainRegex.matches(cleaned)) cleaned else null
    }

    fun isDohCanaryDomain(domain: String): Boolean {
        val normalized = normalizeDomain(domain) ?: domain.trim().lowercase(Locale.ROOT).trim('.')
        return normalized == FIREFOX_DOH_CANARY_DOMAIN || normalized.endsWith(".$FIREFOX_DOH_CANARY_DOMAIN")
    }

    fun isBlockedDomain(domain: String, customDomains: Set<String> = emptySet()): Boolean {
        val normalized = normalizeDomain(domain) ?: domain.trim().lowercase(Locale.ROOT).trim('.')
        if (normalized.isEmpty()) return false
        if (blockedTlds.any { tld -> normalized.endsWith(tld) }) return true

        val combined = defaultBlockedDomains + customDomains.mapNotNull(::normalizeDomain)
        if (combined.any { blocked -> normalized == blocked || normalized.endsWith(".$blocked") }) {
            return true
        }
        if (blockedSubstrings.any { kw -> normalized.contains(kw) }) return true
        return blockedBoundaryRegex.containsMatchIn(normalized)
    }

    fun isBlockedUrlOrQuery(rawText: String, customDomains: Set<String> = emptySet()): Boolean {
        val lower = rawText.trim().lowercase(Locale.ROOT)
        if (lower.isEmpty()) return false
        val maybeHost = normalizeDomain(lower)
        if (maybeHost != null && isBlockedDomain(maybeHost, customDomains)) {
            return true
        }
        if (blockedTlds.any { tld ->
                lower.contains("$tld/") || lower.contains("$tld?") || lower.endsWith(tld) || lower.contains("$tld ")
            }
        ) {
            return true
        }
        val combined = defaultBlockedDomains + customDomains.mapNotNull(::normalizeDomain)
        if (combined.any { domain -> lower.contains(domain) }) return true
        if (blockedSubstrings.any { kw -> lower.contains(kw) }) return true
        return blockedBoundaryRegex.containsMatchIn(lower)
    }

    /**
     * Best-effort detector for the Instagram Reels player inside com.instagram.android
     * so DMs and regular posts can stay usable while Reels is locked for 24 hours.
     */
    fun isInstagramReelsView(
        root: AccessibilityNodeInfo?,
        eventClassName: String?,
        eventText: String?
    ): Boolean {
        val cls = eventClassName?.lowercase(Locale.ROOT).orEmpty()
        if (cls.contains("clipsviewer") || cls.contains("reelviewer") || cls.contains("clipsactivity")) {
            return true
        }
        val txt = eventText?.lowercase(Locale.ROOT).orEmpty()
        if (txt == "reels" || txt.startsWith("reel by ") || txt.contains("reels viewer")) {
            return true
        }
        if (root == null) return false

        for (viewId in instagramReelsViewIds) {
            val nodes = runCatching { root.findAccessibilityNodeInfosByViewId(viewId) }.getOrNull()
            if (!nodes.isNullOrEmpty()) return true
        }
        for (tabId in instagramReelsTabIds) {
            val nodes = runCatching { root.findAccessibilityNodeInfosByViewId(tabId) }.getOrNull()
            if (nodes?.any { it.isSelected } == true) return true
        }
        // Fallback: look for a selected bottom-nav node explicitly labeled "Reels"
        return hasSelectedReelsTab(root, depth = 0)
    }

    private fun hasSelectedReelsTab(node: AccessibilityNodeInfo?, depth: Int): Boolean {
        if (node == null || depth > 5) return false
        val desc = node.contentDescription?.toString()?.trim()?.lowercase(Locale.ROOT)
        val label = node.text?.toString()?.trim()?.lowercase(Locale.ROOT)
        if (node.isSelected && (desc == "reels" || label == "reels")) {
            return true
        }
        val count = node.childCount
        for (i in 0 until count) {
            val child = runCatching { node.getChild(i) }.getOrNull() ?: continue
            if (hasSelectedReelsTab(child, depth + 1)) return true
        }
        return false
    }
}
