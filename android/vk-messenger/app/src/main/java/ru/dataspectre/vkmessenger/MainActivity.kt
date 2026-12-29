package ru.dataspectre.vkmessenger

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val store = SecureTokenStore(applicationContext)
        setContent { MessengerApp(store) }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MessengerApp(store: SecureTokenStore) {
    var connected by remember { mutableStateOf(store.isConnected()) }
    var displayName by remember { mutableStateOf(store.displayName()) }
    var tokenInput by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    MaterialTheme {
        Scaffold(topBar = { TopAppBar(title = { Text("VK Messenger") }) }) { padding ->
            if (connected) {
                Column(
                    Modifier.fillMaxSize().padding(padding).padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            androidx.compose.material3.Icon(Icons.Default.AccountCircle, contentDescription = null)
                            Text("VK подключён", style = MaterialTheme.typography.titleLarge)
                            Text(displayName)
                            Text("ID: ${store.userId()}")
                        }
                    }
                    Text("Сессия сохранена на устройстве в зашифрованном виде.")
                    OutlinedButton(
                        onClick = {
                            store.clear()
                            connected = false
                            displayName = ""
                            tokenInput = ""
                            status = "Вы вышли из аккаунта. Сохранённая сессия удалена."
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Выйти из аккаунта") }
                    Text("Подключение выполнено. Экран диалогов появится после следующего этапа интеграции VK Messages API.")
                }
            } else {
                Column(
                    Modifier.fillMaxSize().padding(padding).padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    androidx.compose.material3.Icon(Icons.Default.Chat, contentDescription = null)
                    Text("Подключение VK", style = MaterialTheme.typography.headlineMedium)
                    Text("Приложение VK: vk-sh · ID 5791134")
                    Text("Вставь access_token или целую ссылку перенаправления VK, содержащую access_token.")
                    OutlinedTextField(
                        value = tokenInput,
                        onValueChange = { tokenInput = it; status = "" },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Токен или ссылка VK") },
                        placeholder = { Text("Вставь скопированный токен") },
                        visualTransformation = PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(
                            capitalization = KeyboardCapitalization.None,
                            keyboardType = KeyboardType.Ascii
                        ),
                        minLines = 2,
                        maxLines = 4,
                        enabled = !busy
                    )
                    Button(
                        onClick = {
                            val token = VkApiClient.extractToken(tokenInput)
                            if (token == null) {
                                status = "Не удалось распознать токен. Проверь вставленный текст."
                            } else {
                                busy = true
                                status = "Проверяю токен через VK API…"
                                scope.launch {
                                    val result = VkApiClient.validateToken(token)
                                    result.onSuccess { profile ->
                                        store.save(token, profile.userId, profile.displayName)
                                        displayName = profile.displayName
                                        connected = true
                                        tokenInput = ""
                                        status = "Аккаунт подключён."
                                    }.onFailure { error ->
                                        status = error.message ?: "Не удалось проверить токен."
                                    }
                                    busy = false
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        enabled = !busy && tokenInput.isNotBlank()
                    ) {
                        if (busy) CircularProgressIndicator() else Text("Проверить и подключить VK")
                    }
                    if (status.isNotBlank()) Text(status, color = MaterialTheme.colorScheme.primary)
                    Card(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            androidx.compose.material3.Icon(Icons.Default.Lock, contentDescription = null)
                            Text("Защита токена", style = MaterialTheme.typography.titleMedium)
                            Text("Токен проверяется на VK API и сохраняется только после успешной проверки. Он шифруется Android Keystore и удаляется при выходе.")
                        }
                    }
                    Spacer(Modifier.height(4.dp))
                    Text("Не отправляй токен в чат и не вставляй его в публичные места.")
                }
            }
        }
    }
}
