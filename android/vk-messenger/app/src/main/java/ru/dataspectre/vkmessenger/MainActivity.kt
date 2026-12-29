package ru.dataspectre.vkmessenger

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.weight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Archive
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.Divider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

private enum class MessengerTab { CHATS, ARCHIVE, SETTINGS }

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MessengerApp() }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MessengerApp() {
    var tab by remember { mutableStateOf(MessengerTab.CHATS) }
    MaterialTheme {
        Scaffold(
            topBar = {
                TopAppBar(
                    title = {
                        Text(
                            when (tab) {
                                MessengerTab.CHATS -> "VK Messenger"
                                MessengerTab.ARCHIVE -> "Архив сообщений"
                                MessengerTab.SETTINGS -> "Настройки"
                            }
                        )
                    }
                )
            },
            bottomBar = {
                NavigationBar {
                    NavigationBarItem(
                        selected = tab == MessengerTab.CHATS,
                        onClick = { tab = MessengerTab.CHATS },
                        icon = { androidx.compose.material3.Icon(Icons.Default.Chat, null) },
                        label = { Text("Чаты") }
                    )
                    NavigationBarItem(
                        selected = tab == MessengerTab.ARCHIVE,
                        onClick = { tab = MessengerTab.ARCHIVE },
                        icon = { androidx.compose.material3.Icon(Icons.Default.Archive, null) },
                        label = { Text("Архив") }
                    )
                    NavigationBarItem(
                        selected = tab == MessengerTab.SETTINGS,
                        onClick = { tab = MessengerTab.SETTINGS },
                        icon = { androidx.compose.material3.Icon(Icons.Default.Search, null) },
                        label = { Text("Настройки") }
                    )
                }
            }
        ) { padding ->
            when (tab) {
                MessengerTab.CHATS -> ChatsScreen(Modifier.padding(padding))
                MessengerTab.ARCHIVE -> DeletedArchiveScreen(Modifier.padding(padding))
                MessengerTab.SETTINGS -> SettingsScreen(Modifier.padding(padding))
            }
        }
    }
}

@Composable
private fun ChatsScreen(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxSize().padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Ваши диалоги появятся здесь после подключения VK.")
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Подключение аккаунта VK", style = MaterialTheme.typography.titleMedium)
                Text("Вход будет выполняться через официальный OAuth-процесс. Секреты и токены не вшиваются в APK.")
                Button(onClick = { /* OAuth flow is added after VK app configuration is verified. */ }) {
                    Text("Подключить VK")
                }
            }
        }
    }
}

@Composable
private fun DeletedArchiveScreen(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxSize().padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Локальный архив удалённых сообщений", style = MaterialTheme.typography.titleMedium)
        Text("Здесь будут отображаться сообщения, которые приложение успело сохранить до удаления.")
        Divider()
        Text("Пока архив пуст. После подключения VK приложение начнёт сохранять доступную историю.")
        Text("Важно: сообщения, удалённые до первого получения приложением, восстановить нельзя.")
    }
}

@Composable
private fun SettingsScreen(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxSize().padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Настройки", style = MaterialTheme.typography.titleMedium)
        Text("Локальное хранение истории: будет включено после настройки базы сообщений.")
        Text("Уведомления: будут запрашиваться отдельно на Android.")
        Text("Безопасность: выход из аккаунта удалит сохранённую сессию.")
    }
}
