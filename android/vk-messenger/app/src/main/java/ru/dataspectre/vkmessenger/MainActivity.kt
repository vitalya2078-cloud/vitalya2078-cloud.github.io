package ru.dataspectre.vkmessenger

import android.os.Bundle
import android.content.Intent
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private const val VK_MESSAGES_AUTH_URL = "https://oauth.vk.com/authorize?client_id=5791134&display=page&redirect_uri=https%3A%2F%2Foauth.vk.com%2Fblank.html&scope=messages%2Coffline&response_type=token&v=5.199"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MessengerApp(SecureTokenStore(applicationContext)) }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MessengerApp(store: SecureTokenStore) {
    var connected by remember { mutableStateOf(store.isConnected()) }
    var displayName by remember { mutableStateOf(store.displayName()) }
    var tokenInput by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var permissionWarning by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var dialogs by remember { mutableStateOf(emptyList<VkDialog>()) }
    var selected by remember { mutableStateOf<VkDialog?>(null) }
    var messages by remember { mutableStateOf(emptyList<VkMessage>()) }
    var draft by remember { mutableStateOf("") }
    var search by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val token = remember(connected) { if (connected) store.readToken() else null }

    fun openVkAuthorization(clearExisting: Boolean = false) {
        if (clearExisting) {
            store.clear()
            connected = false
            displayName = ""
            tokenInput = ""
            dialogs = emptyList()
            selected = null
            messages = emptyList()
            permissionWarning = ""
        }
        status = "После подтверждения скопируй полный адрес страницы и вставь его в поле токена."
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(VK_MESSAGES_AUTH_URL)))
    }

    fun loadDialogs() {
        val t = token ?: return
        busy = true
        scope.launch {
            try { dialogs = VkApiClient.getDialogs(t); status = "Диалоги обновлены" }
            catch (e: Exception) { status = e.message ?: "Не удалось загрузить диалоги" }
            busy = false
        }
    }
    fun openDialog(dialog: VkDialog) {
        selected = dialog
        search = ""
        val t = token ?: return
        busy = true
        scope.launch {
            try { messages = VkApiClient.getHistory(t, dialog.peerId) }
            catch (e: Exception) { status = e.message ?: "Не удалось загрузить историю" }
            busy = false
        }
    }

    LaunchedEffect(connected) {
        if (connected) {
            val currentToken = token
            if (currentToken != null) {
                val permissions = runCatching { VkApiClient.getAppPermissions(currentToken) }.getOrNull()
                    ?.takeIf { it >= 0L }
                permissionWarning = when {
                    permissions == null ->
                        "Не удалось проверить права токена через account.getAppPermissions. Список диалогов пока не запрашивается."
                    (permissions and 4096L) == 0L ->
                        "У токена нет права Messages (4096). Старый адрес vk-sh запрашивал только photos. Нужна повторная авторизация с правами messages и offline."
                    else -> ""
                }
                if (permissions != null && (permissions and 4096L) != 0L) {
                    loadDialogs()
                } else {
                    dialogs = emptyList()
                    status = "Доступ к сообщениям не подтверждён. Получи новый токен с правом Messages."
                }
            }
        }
    }
    LaunchedEffect(selected?.peerId, connected) {
        val peer = selected?.peerId
        val t = token
        if (connected && peer != null && t != null) {
            while (true) {
                delay(15000)
                try { messages = VkApiClient.getHistory(t, peer) }
                catch (e: Exception) { status = e.message ?: "Не удалось обновить сообщения" }
            }
        }
    }

    MaterialTheme {
        Scaffold(topBar = {
            TopAppBar(
                title = { Text(selected?.title ?: "VK Messenger") },
                navigationIcon = {
                    if (selected != null) IconButton(onClick = { selected = null }) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Назад")
                    }
                },
                actions = {
                    if (connected && selected == null) IconButton(onClick = { loadDialogs() }) {
                        Icon(Icons.Default.Refresh, contentDescription = "Обновить")
                    }
                }
            )
        }) { padding ->
            when {
                !connected -> Column(Modifier.fillMaxSize().padding(padding).padding(24.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Icon(Icons.Default.Chat, contentDescription = null)
                    Text("Подключение VK", style = MaterialTheme.typography.headlineMedium)
                    Text("Приложение: vk-sh · ID 5791134")
                    Text("Вставь access_token или целую ссылку перенаправления VK, содержащую access_token.")
                    Button(onClick = { openVkAuthorization() }, Modifier.fillMaxWidth()) {
                        Text("Получить токен с доступом к сообщениям")
                    }
                    Text("Откроется VK с запросом прав messages и offline. После подтверждения скопируй полный адрес из адресной строки и вставь его ниже.")
                    OutlinedTextField(tokenInput, { tokenInput = it; status = "" }, Modifier.fillMaxWidth(),
                        label = { Text("Токен или ссылка VK") }, visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None, keyboardType = KeyboardType.Ascii),
                        minLines = 2, maxLines = 4, enabled = !busy)
                    Button(onClick = {
                        val value = VkApiClient.extractToken(tokenInput)
                        if (value == null) status = "Не удалось распознать токен."
                        else {
                            busy = true; status = "Проверяю токен…"
                            scope.launch {
                                val result = VkApiClient.validateToken(value)
                                result.onSuccess { p ->
                                    store.save(value, p.userId, p.displayName); displayName = p.displayName
                                    permissionWarning = ""
                                    connected = true; tokenInput = ""; status = "Токен принят. Проверяю право Messages…"
                                }.onFailure { status = it.message ?: "Ошибка проверки" }
                                busy = false
                            }
                        }
                    }, Modifier.fillMaxWidth(), enabled = !busy && tokenInput.isNotBlank()) {
                        if (busy) CircularProgressIndicator() else Text("Проверить и подключить VK")
                    }
                    if (status.isNotBlank()) Text(status, color = MaterialTheme.colorScheme.primary)
                    Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Default.Lock, contentDescription = null)
                        Text("Токен хранится в зашифрованном виде на устройстве и удаляется при выходе.")
                    } }
                }
                selected == null -> Column(Modifier.fillMaxSize().padding(padding)) {
                    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column { Text(displayName, style = MaterialTheme.typography.titleMedium); Text("${dialogs.size} диалогов") }
                        TextButton(onClick = { store.clear(); connected = false; dialogs = emptyList(); messages = emptyList(); permissionWarning = ""; status = "" }) { Text("Выйти") }
                    }
                    if (permissionWarning.isNotBlank()) {
                        Card(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp)) {
                            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text(permissionWarning, color = MaterialTheme.colorScheme.error)
                                Button(onClick = { openVkAuthorization(clearExisting = true) }, Modifier.fillMaxWidth()) {
                                    Text("Повторно авторизоваться с Messages")
                                }
                                Text("Если VK не предложит право messages или снова вернёт отказ, значит VK ограничил Messages API для этого типа приложения. Сам APK не может снять это ограничение.")
                            }
                        }
                    }
                    if (status.isNotBlank()) Text(status, Modifier.padding(horizontal = 16.dp), color = MaterialTheme.colorScheme.secondary)
                    if (busy && dialogs.isEmpty()) Box(Modifier.fillMaxSize(), contentAlignment = androidx.compose.ui.Alignment.Center) { CircularProgressIndicator() }
                    else LazyColumn {
                        items(dialogs) { dialog ->
                            ListItem(
                                headlineContent = { Text(dialog.title) },
                                supportingContent = { Text(dialog.preview.ifBlank { "Нет текста сообщения" }, maxLines = 2) },
                                trailingContent = { if (dialog.unread > 0) Badge { Text(dialog.unread.toString()) } },
                                leadingContent = { Icon(Icons.Default.AccountCircle, contentDescription = null) },
                                modifier = Modifier.clickable { openDialog(dialog) }
                            )
                            HorizontalDivider()
                        }
                    }
                }
                else -> Column(Modifier.fillMaxSize().padding(padding)) {
                    OutlinedTextField(search, { search = it }, Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
                        label = { Text("Поиск в загруженной истории") }, singleLine = true)
                    if (busy && messages.isEmpty()) Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = androidx.compose.ui.Alignment.Center) { CircularProgressIndicator() }
                    else LazyColumn(Modifier.weight(1f).fillMaxWidth(), contentPadding = PaddingValues(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(messages.filter { search.isBlank() || it.text.contains(search, true) }) { message ->
                            Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(12.dp)) {
                                Text(if (message.outgoing) "Вы" else "Собеседник", style = MaterialTheme.typography.labelSmall)
                                Text(message.text.ifBlank { "Вложение или служебное сообщение" })
                                Text(SimpleDateFormat("dd.MM.yy HH:mm", Locale.getDefault()).format(Date(message.date * 1000)), style = MaterialTheme.typography.labelSmall)
                            } }
                        }
                    }
                    Row(Modifier.fillMaxWidth().padding(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(draft, { draft = it }, Modifier.weight(1f), placeholder = { Text("Сообщение…") }, maxLines = 4)
                        Button(onClick = {
                            val t = token; val peer = selected?.peerId; val textToSend = draft
                            if (t != null && peer != null && textToSend.isNotBlank()) {
                                busy = true
                                scope.launch {
                                    try {
                                        VkApiClient.sendMessage(t, peer, textToSend)
                                        draft = ""
                                        messages = VkApiClient.getHistory(t, peer)
                                        status = ""
                                    } catch (e: Exception) { status = e.message ?: "Ошибка отправки" }
                                    busy = false
                                }
                            }
                        }, enabled = draft.isNotBlank() && !busy) { Text("➤") }
                    }
                    if (status.isNotBlank()) Text(status, Modifier.padding(horizontal = 12.dp), color = MaterialTheme.colorScheme.error)
                }
            }
        }
    }
}
