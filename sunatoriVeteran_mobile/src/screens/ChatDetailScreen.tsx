import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supportService, ISupportMessage } from '../services/support.service';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../redux/store';
import { useTheme } from '../context/ThemeContext';

export default function ChatDetailScreen({ route, navigation }: any) {
  const { theme, isDarkMode } = useTheme();
  const styles = getStyles(theme, isDarkMode);
  const { chatId, subject, status } = route.params;
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const flatListRef = useRef<FlatList>(null);
  
  const user = useSelector((state: RootState) => state.auth.user);

  const { data: messages, isLoading } = useQuery({
    queryKey: ['chatMessages', chatId],
    queryFn: () => supportService.getChatMessages(chatId),
    refetchInterval: 5000, // Poll every 5s for new messages
  });

  const { mutate: sendMessage, isPending: isSending } = useMutation({
    mutationFn: () => supportService.sendMessage(chatId, message),
    onSuccess: () => {
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['chatMessages', chatId] });
    },
    onError: (err: any) => {
      Alert.alert('Помилка', err?.response?.data?.error || 'Не вдалося відправити повідомлення');
    }
  });

  const handleSend = () => {
    if (!message.trim()) return;
    sendMessage();
  };

  useEffect(() => {
    navigation.setOptions({
      title: subject,
      headerTitleStyle: { fontSize: 16 }
    });
  }, [navigation, subject]);

  const renderItem = ({ item }: { item: ISupportMessage }) => {
    const isMe = item.senderRole !== 'ADMIN'; // В мобільному додатку користувач це не адмін
    
    return (
      <View style={[styles.messageWrapper, isMe ? styles.messageWrapperMe : styles.messageWrapperAdmin]}>
        <View style={[styles.messageBubble, isMe ? styles.messageBubbleMe : styles.messageBubbleAdmin]}>
          {!isMe && <Text style={styles.senderName}>🛡️ Адміністратор</Text>}
          <Text style={[styles.messageText, isMe ? styles.messageTextMe : styles.messageTextAdmin]}>
            {item.message}
          </Text>
          <Text style={[styles.timeText, isMe ? styles.timeTextMe : styles.timeTextAdmin]}>
            {new Date(item.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {status === 'CLOSED' && (
        <View style={styles.closedBanner}>
          <Ionicons name="information-circle" size={20} color="#856404" />
          <Text style={styles.closedText}>Це звернення закрите. Ви не можете надсилати сюди повідомлення.</Text>
        </View>
      )}

      {isLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /></View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages || []}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />
      )}

      {status !== 'CLOSED' && (
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Введіть повідомлення..."
            placeholderTextColor={theme.textSecondary}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity 
            style={[styles.sendBtn, (!message.trim() || isSending) && styles.sendBtnDisabled]} 
            onPress={handleSend}
            disabled={!message.trim() || isSending}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="send" size={20} color="#fff" style={{ marginLeft: 3 }} />
            )}
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const getStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContainer: { padding: 15, paddingBottom: 20 },
  
  closedBanner: { flexDirection: 'row', backgroundColor: '#fff3cd', padding: 12, alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: '#ffeeba' },
  closedText: { color: '#856404', fontSize: 13, flex: 1 },

  messageWrapper: { marginBottom: 15, flexDirection: 'row' },
  messageWrapperMe: { justifyContent: 'flex-end' },
  messageWrapperAdmin: { justifyContent: 'flex-start' },
  
  messageBubble: { maxWidth: '80%', padding: 12, borderRadius: 16 },
  messageBubbleMe: { backgroundColor: theme.primary, borderBottomRightRadius: 4 },
  messageBubbleAdmin: { backgroundColor: theme.card, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: theme.border },
  
  senderName: { fontSize: 12, fontWeight: 'bold', color: theme.primary, marginBottom: 4 },
  
  messageText: { fontSize: 15, lineHeight: 20 },
  messageTextMe: { color: '#fff' },
  messageTextAdmin: { color: theme.text },
  
  timeText: { fontSize: 11, marginTop: 4, alignSelf: 'flex-end' },
  timeTextMe: { color: 'rgba(255,255,255,0.7)' },
  timeTextAdmin: { color: theme.textSecondary },
  
  inputContainer: { flexDirection: 'row', padding: 12, backgroundColor: theme.card, borderTopWidth: 1, borderTopColor: theme.border, alignItems: 'flex-end' },
  input: { flex: 1, backgroundColor: isDarkMode ? '#2a2a2a' : '#f0fafa', borderWidth: 1, borderColor: isDarkMode ? '#444' : '#b2dfdb', borderRadius: 20, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15, color: theme.text, maxHeight: 100, minHeight: 45 },
  sendBtn: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center', marginLeft: 10, marginBottom: 2 },
  sendBtnDisabled: { opacity: 0.5 }
});
