package ru.dataspectre.vkmessenger

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class VkProfile(val userId: Long, val displayName: String, val appPermissions: Long? = null)
data class VkDialog(val peerId: Long, val title: String, val preview: String, val unread: Int, val lastMessageId: Long)
data class VkMessage(val id: Long, val peerId: Long, val fromId: Long, val text: String, val date: Long, val outgoing: Boolean, val deleted: Boolean = false)

object VkApiClient {
    private const val API_VERSION = "5.199"

    fun extractToken(input: String): String? {
        val trimmed = input.trim()
        if (trimmed.isEmpty()) return null
        val candidate = if (trimmed.contains("access_token=")) {
            val fragment = trimmed.substringAfter('#', trimmed)
            fragment.split('&').firstOrNull { it.startsWith("access_token=") }
                ?.substringAfter('=')?.let { java.net.URLDecoder.decode(it, "UTF-8") }
        } else trimmed
        return candidate?.takeIf { it.length >= 20 && !it.any { ch -> ch.isWhitespace() } }
    }

    private suspend fun call(token: String, method: String, params: Map<String, String> = emptyMap()): JSONObject =
        withContext(Dispatchers.IO) {
            val connection = (URL("https://api.vk.com/method/$method").openConnection() as HttpURLConnection)
            try {
                connection.requestMethod = "POST"
                connection.connectTimeout = 15000
                connection.readTimeout = 20000
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8")
                val values = params + mapOf("access_token" to token, "v" to API_VERSION)
                val body = values.entries.joinToString("&") { (k, v) ->
                    "${URLEncoder.encode(k, "UTF-8")}=${URLEncoder.encode(v, "UTF-8")}"
                }
                connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                val code = connection.responseCode
                val stream = if (code in 200..299) connection.inputStream else connection.errorStream
                val json = JSONObject(stream.bufferedReader().use { it.readText() })
                if (json.has("error")) {
                    val error = json.getJSONObject("error")
                    val code = error.optInt("error_code")
                    val subcode = error.optInt("error_subcode")
                    val message = error.optString("error_msg", "ошибка API")
                    val explanation = when {
                        code == 15 && subcode == 1133 ->
                            "VK не выдал этому приложению разрешение на вызов метода."
                        code == 15 && subcode == 1134 ->
                            "VK запрещает этот метод для текущего типа приложения."
                        code == 15 && method.startsWith("messages.") ->
                            "Токен принят, но VK не разрешил приложению Messages API. Это ограничение прав приложения/токена, а не ошибка сети."
                        else -> ""
                    }
                    val suffix = if (subcode > 0) "/$subcode" else ""
                    throw IllegalStateException(buildString {
                        append("VK $method: $message (код $code$suffix)")
                        if (explanation.isNotBlank()) append("\\n$explanation")
                    })
                }
                json
            } finally { connection.disconnect() }
        }

    suspend fun validateToken(token: String): Result<VkProfile> = runCatching {
        val root = call(token, "users.get", mapOf("fields" to "first_name,last_name"))
        val user = root.getJSONArray("response").getJSONObject(0)
        val id = user.getLong("id")
        val permissions = runCatching { getAppPermissions(token) }.getOrNull()
        VkProfile(id, listOf(user.optString("first_name"), user.optString("last_name"))
            .filter { it.isNotBlank() }.joinToString(" ").ifBlank { "VK ID $id" }, permissions)
    }

    suspend fun getAppPermissions(token: String): Long {
        val root = call(token, "account.getAppPermissions")
        return root.optLong("response", -1L)
    }

    suspend fun getDialogs(token: String): List<VkDialog> {
        val root = call(token, "messages.getConversations", mapOf(
            "count" to "100", "filter" to "all", "extended" to "1", "fields" to "first_name,last_name,photo_100"
        ))
        val response = root.getJSONObject("response")
        val profiles = mutableMapOf<Long, String>()
        response.optJSONArray("profiles")?.let { arr ->
            for (i in 0 until arr.length()) {
                val p = arr.getJSONObject(i); profiles[p.optLong("id")] =
                    listOf(p.optString("first_name"), p.optString("last_name")).filter { it.isNotBlank() }.joinToString(" ")
            }
        }
        val groups = mutableMapOf<Long, String>()
        response.optJSONArray("groups")?.let { arr ->
            for (i in 0 until arr.length()) { val g = arr.getJSONObject(i); groups[g.optLong("id")] = g.optString("name") }
        }
        val items = response.optJSONArray("items") ?: JSONArray()
        return (0 until items.length()).mapNotNull { i ->
            val item = items.optJSONObject(i) ?: return@mapNotNull null
            val conversation = item.optJSONObject("conversation") ?: return@mapNotNull null
            val peer = conversation.optJSONObject("peer") ?: return@mapNotNull null
            val peerId = peer.optLong("id")
            val message = item.optJSONObject("last_message")
            val title = when {
                peerId >= 2000000000L -> conversation.optJSONObject("chat_settings")?.optString("title").orEmpty().ifBlank { "Беседа" }
                peerId < 0 -> groups[-peerId] ?: "Сообщество"
                else -> profiles[peerId] ?: "VK ID $peerId"
            }
            VkDialog(peerId, title, message?.optString("text").orEmpty(), conversation.optJSONObject("unread_count")?.optInt("count") ?: conversation.optInt("unread_count"), message?.optLong("id") ?: 0L)
        }
    }

    suspend fun getHistory(token: String, peerId: Long, count: Int = 60): List<VkMessage> {
        val root = call(token, "messages.getHistory", mapOf("peer_id" to peerId.toString(), "count" to count.coerceIn(1, 200).toString(), "rev" to "1"))
        val response = root.getJSONObject("response")
        val items = response.optJSONArray("items") ?: JSONArray()
        return (0 until items.length()).mapNotNull { i ->
            val m = items.optJSONObject(i) ?: return@mapNotNull null
            VkMessage(m.optLong("id"), peerId, m.optLong("from_id"), m.optString("text"), m.optLong("date"), m.optLong("from_id") == m.optLong("peer_id") || m.optInt("out") == 1)
        }
    }

    suspend fun sendMessage(token: String, peerId: Long, text: String): Long {
        require(text.isNotBlank()) { "Сообщение пустое" }
        val randomId = java.security.SecureRandom().nextInt(Int.MAX_VALUE)
        val root = call(token, "messages.send", mapOf("peer_id" to peerId.toString(), "random_id" to randomId.toString(), "message" to text))
        val response = root.opt("response")
        return (response as? Number)?.toLong() ?: (response as? JSONObject)?.optLong("message_id", 0L) ?: 0L
    }
}
