package com.focusguardian.app.data.filter

import java.util.Locale

/**
 * Curated local domain and keyword filter used by both AdultContentVpnService (DNS level)
 * and FocusMonitorAccessibilityService (browser URL bar level).
 */
object AdultContentFilter {

    private val defaultBlockedDomains = setOf(
        "pornhub.com",
        "xvideos.com",
        "xnxx.com",
        "xhamster.com",
        "redtube.com",
        "youporn.com",
        "tube8.com",
        "spankbang.com",
        "eporner.com",
        "chaturbate.com",
        "onlyfans.com",
        "stripchat.com",
        "cam4.com",
        "bongacams.com",
        "livejasmin.com",
        "brazzers.com",
        "naughtyamerica.com",
        "beeg.com",
        "tnaflix.com",
        "hqporner.com",
        "rule34.xxx",
        "hentaihaven.xxx"
    )

    private val blockedKeywords = listOf(
        "porn", "xxx", "hentai", "nsfw", "xvideos", "xnxx", "xhamster",
        "redtube", "youporn", "chaturbate", "stripchat", "camgirl",
        "adultvideo", "escort", "fetish", "erotic"
    )

    val supportedBrowserPackages = setOf(
        "com.android.chrome",
        "org.mozilla.firefox",
        "com.brave.browser",
        "com.microsoft.emmx",
        "com.sec.android.app.sbrowser",
        "com.opera.browser"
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

    fun isBlockedDomain(domain: String, customDomains: Set<String> = emptySet()): Boolean {
        val normalized = normalizeDomain(domain) ?: domain.trim().lowercase(Locale.ROOT)
        val combined = defaultBlockedDomains + customDomains.mapNotNull(::normalizeDomain)
        if (combined.any { blocked -> normalized == blocked || normalized.endsWith(".$blocked") }) {
            return true
        }
        return blockedKeywords.any { kw -> normalized.contains(kw) }
    }

    fun isBlockedUrlOrQuery(rawText: String, customDomains: Set<String> = emptySet()): Boolean {
        val lower = rawText.trim().lowercase(Locale.ROOT)
        if (lower.isEmpty()) return false
        val maybeHost = normalizeDomain(lower)
        if (maybeHost != null && isBlockedDomain(maybeHost, customDomains)) {
            return true
        }
        val combined = defaultBlockedDomains + customDomains.mapNotNull(::normalizeDomain)
        if (combined.any { domain -> lower.contains(domain) }) return true
        return blockedKeywords.any { kw -> lower.contains(kw) }
    }
}
