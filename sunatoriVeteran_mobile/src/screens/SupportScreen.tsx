import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Modal, TextInput, Alert, RefreshControl } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supportService, ISupportChat } from '../services/support.service';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

export default function SupportScreen({ navigation }: any) {
  const { theme, isDarkMode } = useTheme();
  const styles = getStyles(theme, isDarkMode);
  const queryClient = useQueryClient();
  const [modalVisible, setModalVisible] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const { data: chats, isLoading } = useQuery({
    queryKey: ['mySupportChats'],
    queryFn: () => supportService.getMyChats(),
  });

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['mySupportChats'] });
    setRefreshing(false);
  }, [queryClient]);

  const { mutate: createChat, isPending: isCreating } = useMutation({
    mutationFn: () => supportService.createChat(subject, message),
    onSuccess: () => {
      setModalVisible(false);
      setSubject('');
      setMessage('');
      queryClient.invalidateQueries({ queryKey: ['mySupportChats'] });
    },
    onError: (err: any) => {
      Alert.alert('Помилка', err?.response?.data?.error || 'Не вдалося створити звернення');
    }
  });

  const handleCreate = () => {
    if (!subject.trim() || !message.trim()) {
      Alert.alert('Увага', 'Будь ласка, заповніть тему та повідомлення');
      return;
    }
    createChat();
  };

  const getStatusLabel = (status: string) => {
    return status === 'OPEN' ? 'Відкрито' : 'Закрито';
  };

  const getStatusColor = (status: string) => {
    return status === 'OPEN' ? '#27ae60' : '#95a5a6';
  };

  const renderItem = ({ item }: { item: ISupportChat }) => (
    <TouchableOpacity 
      style={styles.chatCard}
      onPress={() => navigation.navigate('ChatDetail', { chatId: item.id, subject: item.subject, status: item.status })}
    >
      <View style={styles.chatHeader}>
        <Text style={styles.chatSubject} numberOfLines={1}>{item.subject}</Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.statusText}>{getStatusLabel(item.status)}</Text>
        </View>
      </View>
      <View style={styles.chatFooter}>
        <Text style={styles.chatDate}>{new Date(item.createdAt).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
        <Ionicons name="chevron-forward" size={20} color="#ccc" />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Підтримка</Text>
        <Text style={styles.subtitle}>Звернення до адміністратора</Text>
      </View>

      {isLoading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /></View>
      ) : (
        <FlatList
          data={chats || []}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0d7377']} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={60} color="#ccc" />
              <Text style={styles.emptyText}>У вас ще немає звернень.</Text>
            </View>
          }
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      {/* Modal create chat */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setModalVisible(false)}>
          <View style={styles.bottomSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Нове звернення</Text>
            
            <Text style={styles.label}>Тема</Text>
            <TextInput 
              style={styles.input}
              placeholder="Коротко про проблему"
              placeholderTextColor={theme.textSecondary}
              value={subject}
              onChangeText={setSubject}
            />

            <Text style={styles.label}>Повідомлення</Text>
            <TextInput 
              style={[styles.input, styles.textArea]}
              placeholder="Опишіть ситуацію детальніше..."
              placeholderTextColor={theme.textSecondary}
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <TouchableOpacity style={styles.submitBtn} onPress={handleCreate} disabled={isCreating}>
              <Text style={styles.submitBtnText}>{isCreating ? 'Відправка...' : 'Створити'}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

const getStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  header: { padding: 20, backgroundColor: theme.card, borderBottomWidth: 1, borderBottomColor: theme.border },
  title: { fontSize: 24, fontWeight: 'bold', color: theme.text },
  subtitle: { fontSize: 14, color: theme.textSecondary, marginTop: 4 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContainer: { padding: 15, paddingBottom: 80 },
  chatCard: { backgroundColor: theme.card, padding: 16, borderRadius: 12, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, borderWidth: 1, borderColor: theme.border },
  chatHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  chatSubject: { fontSize: 16, fontWeight: 'bold', color: theme.text, flex: 1, marginRight: 10 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  chatFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chatDate: { fontSize: 12, color: theme.textSecondary },
  emptyContainer: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: theme.textSecondary, marginTop: 10, fontSize: 16 },
  
  fab: { position: 'absolute', bottom: 20, right: 20, width: 60, height: 60, borderRadius: 30, backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center', elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  bottomSheet: { backgroundColor: theme.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 40 },
  sheetHandle: { width: 40, height: 5, backgroundColor: theme.border, borderRadius: 3, alignSelf: 'center', marginBottom: 15 },
  sheetTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: theme.text },
  label: { fontSize: 14, fontWeight: 'bold', color: theme.text, marginBottom: 6 },
  input: { backgroundColor: isDarkMode ? '#2a2a2a' : '#f0fafa', borderWidth: 1, borderColor: isDarkMode ? '#444' : '#b2dfdb', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 12, fontSize: 16, color: theme.text, marginBottom: 16 },
  textArea: { height: 100 },
  submitBtn: { backgroundColor: theme.primary, padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});
