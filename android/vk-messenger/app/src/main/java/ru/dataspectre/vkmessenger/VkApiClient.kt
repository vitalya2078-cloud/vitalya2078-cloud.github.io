package ru.dataspectre.vkmessenger

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class VkProfile(val userId: Long, val displayName: String)

object VkApiClient {
    private const val API_VERSION = "5.199"

    /** Accepts a raw access token or a copied VK redirect URL containing #access_token=. */
    fun extractToken(input: String): String? {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return null
        val candidate = if (trimmed.contains("access_token=")) {
            val fragment = trimmed.substringAfter('#', trimmed)
            fragment.split('&')
                .firstOrNull { it.startsWith("access_token=") }
                ?.substringAfter('=')
                ?.let { java.net.URLDecoder.decode(it, "UTF-8") }
        } else trimmed
        return candidate?.takeIf { it.length >= 20 && !it.any { ch -> ch.isWhitespace() } }
    }

    suspend fun validateToken(token: String): Result<VkProfile> = withContext(Dispatchers.IO) {
        runCatching {
            val connection = (URL("https://api.vk.com/method/users.get").openConnection() as HttpURLConnection)
            try {
                connection.requestMethod = "POST"
                connection.connectTimeout = 15000
                connection.readTimeout = 15000
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
                val body = listOf(
                    "access_token" to token,
                    "v" to API_VERSION,
                    "fields" to "first_name,last_name"
                ).joinToString("&") { (key, value) ->
                    "$key=${URLEncoder.encode(value, "UTF-8")}"
                }
                connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                val responseCode = connection.responseCode
                val stream = if (responseCode in 200..299) connection.inputStream else connection.errorStream
                val responseText = stream.bufferedReader().use { it.readText() }
                val json = JSONObject(responseText)
                if (json.has("error")) {
                    val error = json.getJSONObject("error")
                    throw IllegalStateException(
                        "VK отклонил токен: ${error.optString("error_msg", "ошибка авторизации")} (код ${error.optInt("error_code")})."
                    )
                }
                val user = json.getJSONArray("response").getJSONObject(0)
                val id = user.getLong("id")
                val name = listOf(user.optString("first_name"), user.optString("last_name"))
                    .filter { it.isNotBlank() }.joinToString(" ")
                VkProfile(id, name.ifBlank { "VK ID $id" })
            } finally {
                connection.disconnect()
            }
        }
    }
}
