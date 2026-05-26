import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, ActivityIndicator, Alert, Modal, RefreshControl, TextInput, Switch } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../redux/store';
import { clearUser } from '../redux/slices/authSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authService } from '../services/auth.service';
import { bookingService } from '../services/booking.service';
import { verificationService } from '../services/verification.service';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../context/ThemeContext';

export default function ProfileScreen({ navigation }: any) {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'profile' | 'bookings' | 'verification'>('profile');
  const [refreshing, setRefreshing] = useState(false);
  const { isDarkMode, toggleTheme, theme } = useTheme();
  const styles = getStyles(theme);

  // Load User Data
  const { data: userData, isLoading: isUserLoading } = useQuery({
    queryKey: ['userData'],
    queryFn: () => authService.getUserData(),
  });

  // Load Bookings
  const { data: userBookings, isLoading: isBookingsLoading } = useQuery({
    queryKey: ['userBookings'],
    queryFn: () => bookingService.getUserBookings(),
  });

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['userData'] }),
      queryClient.invalidateQueries({ queryKey: ['userBookings'] })
    ]);
    setRefreshing(false);
  }, [queryClient]);

  const handleLogout = async () => {
    try {
      await authService.logout();
      await AsyncStorage.removeItem('jwt');
      dispatch(clearUser());
      navigation.replace('Login');
    } catch (e) {
      Alert.alert('Помилка', 'Не вдалося вийти з акаунту');
    }
  };

  const renderTabs = () => (
    <View style={styles.tabsContainer}>
      <TouchableOpacity 
        style={[styles.tab, activeTab === 'profile' && styles.activeTab]} 
        onPress={() => setActiveTab('profile')}
      >
        <Ionicons name="person-outline" size={24} color={activeTab === 'profile' ? theme.primary : theme.textSecondary} />
        <Text style={[styles.tabText, activeTab === 'profile' && styles.activeTabText]}>Профіль</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={[styles.tab, activeTab === 'bookings' && styles.activeTab]} 
        onPress={() => setActiveTab('bookings')}
      >
        <Ionicons name="calendar-outline" size={24} color={activeTab === 'bookings' ? theme.primary : theme.textSecondary} />
        <Text style={[styles.tabText, activeTab === 'bookings' && styles.activeTabText]}>Мої заявки</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.tab, activeTab === 'verification' && styles.activeTab]} 
        onPress={() => setActiveTab('verification')}
      >
        <Ionicons name="checkmark-circle-outline" size={24} color={activeTab === 'verification' ? theme.primary : theme.textSecondary} />
        <Text style={[styles.tabText, activeTab === 'verification' && styles.activeTabText]}>Верифікація</Text>
      </TouchableOpacity>
    </View>
  );

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'PENDING': return 'Розглядається';
      case 'CONFIRMED': return 'Очікує оплати';
      case 'PAID': return 'Оплачено';
      case 'REJECTED': return 'Відхилено';
      case 'CANCELLED': return 'Скасовано';
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return '#f39c12';
      case 'CONFIRMED': return '#3498db';
      case 'PAID': return '#27ae60';
      case 'REJECTED': return '#e74c3c';
      case 'CANCELLED': return '#95a5a6';
      default: return '#666';
    }
  };

  // VERIFICATION LOGIC
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [documentUri, setDocumentUri] = useState<string | null>(null);
  const [pickerModalVisible, setPickerModalVisible] = useState(false);
  const [pickerType, setPickerType] = useState<'photo' | 'document' | null>(null);

  // Payment states
  const [payingBookingId, setPayingBookingId] = useState<number | null>(null);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  const openPickerModal = (type: 'photo' | 'document') => {
    setPickerType(type);
    setPickerModalVisible(true);
  };

  const handlePickImage = async (source: 'camera' | 'gallery') => {
    setPickerModalVisible(false);
    if (!pickerType) return;

    if (source === 'camera') {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (permissionResult.granted === false) {
        Alert.alert('Помилка', 'Потрібен дозвіл на доступ до камери!');
        return;
      }
      let result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        if (pickerType === 'photo') setPhotoUri(result.assets[0].uri);
        if (pickerType === 'document') setDocumentUri(result.assets[0].uri);
      }
    } else {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        if (pickerType === 'photo') setPhotoUri(result.assets[0].uri);
        if (pickerType === 'document') setDocumentUri(result.assets[0].uri);
      }
    }
    setPickerType(null);
  };

  const { mutate: verifyAccount, isPending: isVerifying } = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      
      // React Native requires name, type, and uri for files in FormData
      if (photoUri) {
        formData.append('photo', {
          uri: photoUri,
          name: 'photo.jpg',
          type: 'image/jpeg',
        } as any);
      }
      
      if (documentUri) {
        formData.append('document', {
          uri: documentUri,
          name: 'document.jpg',
          type: 'image/jpeg',
        } as any);
      }

      return verificationService.submitVerification(formData);
    },
    onSuccess: () => {
      Alert.alert('Успіх', 'Документи успішно відправлені на перевірку!');
      queryClient.invalidateQueries({ queryKey: ['userData'] });
      setPhotoUri(null);
      setDocumentUri(null);
    },
    onError: (err: any) => {
      Alert.alert('Помилка', err?.message || 'Помилка при відправці документів');
    }
  });

  const handleVerificationSubmit = () => {
    if (!photoUri || !documentUri) {
      Alert.alert('Помилка', 'Будь ласка, завантажте фото та документ');
      return;
    }
    verifyAccount();
  };

  // PAYMENT LOGIC
  const { mutate: payBooking, isPending: isPaying } = useMutation({
    mutationFn: (id: number) => bookingService.payBooking(id),
    onSuccess: () => {
      Alert.alert('Успіх', 'Оплату успішно здійснено!');
      setPayingBookingId(null);
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
      queryClient.invalidateQueries({ queryKey: ['userBookings'] });
    },
    onError: (error: any) => {
      Alert.alert('Помилка', error.message || 'Виникла помилка під час оплати');
    }
  });

  const handlePaymentSubmit = (id: number) => {
    if (cardNumber.length < 16 || cardExpiry.length < 5 || cardCvv.length < 3) {
      Alert.alert('Помилка', 'Будь ласка, введіть коректні дані картки');
      return;
    }
    payBooking(id);
  };

  const handleCardNumberChange = (text: string) => {
    // Format card number with spaces (1234 5678 1234 5678)
    const cleaned = text.replace(/\D/g, '');
    let formatted = '';
    for (let i = 0; i < cleaned.length; i++) {
      if (i > 0 && i % 4 === 0) formatted += ' ';
      formatted += cleaned[i];
    }
    setCardNumber(formatted);
  };

  const handleExpiryChange = (text: string) => {
    // Format MM/YY
    const cleaned = text.replace(/\D/g, '');
    if (cleaned.length >= 3) {
      setCardExpiry(`${cleaned.slice(0,2)}/${cleaned.slice(2,4)}`);
    } else {
      setCardExpiry(cleaned);
    }
  };

  if (isUserLoading || isBookingsLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /></View>;
  }

  const user = userData?.user;

  const API_URL = "http://192.168.0.107:8080";
  let userPhotoUrl = null;
  if (user?.photoPath) {
    let rawPath = user.photoPath.replace(/\\/g, '/');
    if (rawPath.includes('localhost')) rawPath = rawPath.replace('localhost', '192.168.0.107');
    if (!rawPath.startsWith('http')) rawPath = `${API_URL}/${rawPath.replace(/^\//, '')}`;
    userPhotoUrl = rawPath;
  }

  let documentUrl = null;
  if (user?.documentPath) {
    let rawPath = user.documentPath.replace(/\\/g, '/');
    if (rawPath.includes('localhost')) rawPath = rawPath.replace('localhost', '192.168.0.107');
    if (!rawPath.startsWith('http')) rawPath = `${API_URL}/${rawPath.replace(/^\//, '')}`;
    documentUrl = rawPath;
  }

  return (
    <View style={styles.root}>
      {renderTabs()}

      <ScrollView 
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0d7377']} />
        }
      >
        {/* --- TAB: PROFILE --- */}
        {activeTab === 'profile' && (
          <View style={styles.tabContent}>
            <Text style={styles.headerTitle}>Особистий кабінет</Text>
            
            <View style={styles.profileCard}>
              <View style={styles.avatarContainer}>
                {userPhotoUrl ? (
                  <Image source={{ uri: userPhotoUrl }} style={styles.avatarImage} />
                ) : (
                  <Ionicons name="person" size={40} color="#0d7377" />
                )}
              </View>
              <Text style={styles.userName}>{user?.name || 'Невідомо'}</Text>
              <Text style={styles.userEmail}>{user?.email || ''}</Text>
              <View style={styles.roleBadge}>
                <Text style={styles.roleText}>{user?.role === 'ROLE_ADMIN' ? 'Адміністратор' : 'Користувач'}</Text>
              </View>
            </View>

            <View style={styles.themeRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name={isDarkMode ? "moon" : "sunny"} size={24} color={theme.primary} />
                <Text style={styles.themeText}>Темна тема</Text>
              </View>
              <Switch value={isDarkMode} onValueChange={toggleTheme} trackColor={{ false: '#767577', true: theme.primary }} thumbColor="#fff" />
            </View>

            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#fff" />
              <Text style={styles.logoutBtnText}>Вийти з акаунту</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* --- TAB: BOOKINGS --- */}
        {activeTab === 'bookings' && (
          <View style={styles.tabContent}>
            <Text style={styles.headerTitle}>Мої заявки</Text>
            
            {userBookings && userBookings.length > 0 ? (
              userBookings.map((booking: any) => (
                <View key={booking.id} style={styles.bookingCard}>
                  <View style={styles.bookingHeader}>
                    <Text style={styles.bookingTitle}>{booking.sanatorium?.name || 'Санаторій'}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(booking.status) }]}>
                      <Text style={styles.statusText}>{getStatusLabel(booking.status)}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.bookingRow}><Text style={styles.bookingLabel}>Заїзд:</Text><Text style={styles.bookingVal}>{booking.checkInDate}</Text></View>
                  <View style={styles.bookingRow}><Text style={styles.bookingLabel}>Виїзд:</Text><Text style={styles.bookingVal}>{booking.checkOutDate}</Text></View>
                  {booking.packageType && <View style={styles.bookingRow}><Text style={styles.bookingLabel}>Пакет:</Text><Text style={styles.bookingVal}>{booking.packageType}</Text></View>}
                  
                  {booking.totalPrice > 0 && (
                     <View style={styles.bookingRow}><Text style={styles.bookingLabel}>Вартість:</Text><Text style={styles.bookingValPrice}>{booking.totalPrice} ₴</Text></View>
                  )}

                  {booking.status === 'CONFIRMED' && booking.totalPrice > 0 && (
                    <View style={{ marginTop: 15 }}>
                      {payingBookingId === booking.id ? (
                        <View style={styles.paymentForm}>
                          <Text style={styles.paymentTitle}>Безпечна Оплата — {booking.totalPrice} ₴</Text>
                          
                          <Text style={styles.paymentLabel}>Номер картки</Text>
                          <TextInput 
                            style={styles.paymentInput} 
                            placeholder="0000 0000 0000 0000" 
                            keyboardType="numeric" 
                            maxLength={19} 
                            value={cardNumber}
                            onChangeText={handleCardNumberChange}
                          />
                          
                          <View style={styles.paymentRow}>
                            <View style={{ flex: 1, marginRight: 10 }}>
                              <Text style={styles.paymentLabel}>Термін дії</Text>
                              <TextInput 
                                style={styles.paymentInput} 
                                placeholder="MM/YY" 
                                keyboardType="numeric" 
                                maxLength={5} 
                                value={cardExpiry}
                                onChangeText={handleExpiryChange}
                              />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.paymentLabel}>CVV</Text>
                              <TextInput 
                                style={styles.paymentInput} 
                                placeholder="•••" 
                                keyboardType="numeric" 
                                secureTextEntry
                                maxLength={3} 
                                value={cardCvv}
                                onChangeText={(val: string) => setCardCvv(val.replace(/\D/g, ''))}
                              />
                            </View>
                          </View>
                          
                          <View style={styles.paymentActions}>
                            <TouchableOpacity style={styles.cancelPayBtn} onPress={() => setPayingBookingId(null)} disabled={isPaying}>
                              <Text style={styles.cancelPayBtnText}>Скасувати</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.submitPayBtn} onPress={() => handlePaymentSubmit(booking.id)} disabled={isPaying}>
                              {isPaying ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.submitPayBtnText}>Оплатити</Text>}
                            </TouchableOpacity>
                          </View>
                          
                          <TouchableOpacity style={styles.googlePayBtn} onPress={() => handlePaymentSubmit(booking.id)} disabled={isPaying}>
                             <Ionicons name="logo-google" size={16} color="#fff" />
                             <Text style={styles.googlePayText}>Pay</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity 
                          style={styles.payBtn} 
                          onPress={() => setPayingBookingId(booking.id)}
                        >
                          <Ionicons name="card-outline" size={20} color="#fff" />
                          <Text style={styles.payBtnText}>Оплатити {booking.totalPrice} ₴</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {booking.status === 'REJECTED' && booking.rejectionReason && (
                    <View style={styles.rejectedBox}>
                      <Text style={styles.rejectedTitle}>Причина відмови:</Text>
                      <Text style={styles.rejectedText}>{booking.rejectionReason}</Text>
                    </View>
                  )}
                </View>
              ))
            ) : (
              <View style={styles.emptyContainer}>
                <Ionicons name="document-text-outline" size={60} color="#ccc" />
                <Text style={styles.emptyText}>У вас ще немає заявок на бронювання</Text>
              </View>
            )}
          </View>
        )}

        {/* --- TAB: VERIFICATION --- */}
        {activeTab === 'verification' && (
          <View style={styles.tabContent}>
            <Text style={styles.headerTitle}>Верифікація акаунту</Text>
            
            <View style={styles.verificationCard}>
              {user?.verificationStatus === 'APPROVED' ? (
                <View style={styles.center}>
                  <Ionicons name="checkmark-circle" size={60} color="#27ae60" />
                  <Text style={styles.successText}>Ваш акаунт успішно верифіковано!</Text>
                  <Text style={styles.subText}>Тепер ви можете вільно бронювати санаторії.</Text>
                  {documentUrl && (
                     <View style={styles.docPreviewBox}>
                       <Text style={styles.docPreviewTitle}>Ваш документ:</Text>
                       <Image source={{ uri: documentUrl }} style={styles.docPreviewImage} resizeMode="cover" />
                     </View>
                  )}
                </View>
              ) : user?.verificationStatus === 'PENDING' ? (
                <View style={styles.center}>
                  <Ionicons name="time-outline" size={60} color="#f39c12" />
                  <Text style={styles.pendingText}>Заявка на перевірці</Text>
                  <Text style={styles.subText}>Ваші документи розглядаються адміністратором. Це може зайняти деякий час.</Text>
                  {documentUrl && (
                     <View style={styles.docPreviewBox}>
                       <Text style={styles.docPreviewTitle}>Ваш документ:</Text>
                       <Image source={{ uri: documentUrl }} style={styles.docPreviewImage} resizeMode="cover" />
                     </View>
                  )}
                </View>
              ) : (
                <View>
                  {user?.verificationStatus === 'REJECTED' && (
                    <View style={styles.rejectedBox}>
                      <Text style={styles.rejectedTitle}>Вашу попередню заявку відхилено</Text>
                      <Text style={styles.rejectedText}>{user.verificationMessage}</Text>
                    </View>
                  )}
                  
                  <Text style={styles.infoText}>Для того, щоб бронювати санаторії, вам необхідно одноразово підтвердити свою особу та статус ветерана.</Text>
                  
                  <Text style={styles.inputLabel}>Фото (селфі) *</Text>
                  <TouchableOpacity style={styles.imagePickerBtn} onPress={() => openPickerModal('photo')}>
                    {photoUri ? <Image source={{uri: photoUri}} style={styles.previewImage}/> : (
                      <View style={styles.pickerContent}>
                         <Ionicons name="camera-outline" size={32} color="#0d7377" />
                         <Text style={styles.imagePickerText}>Натисніть, щоб додати</Text>
                      </View>
                    )}
                  </TouchableOpacity>

                  <Text style={styles.inputLabel}>Скан-копія УБД або Довідки *</Text>
                  <TouchableOpacity style={styles.imagePickerBtn} onPress={() => openPickerModal('document')}>
                    {documentUri ? <Image source={{uri: documentUri}} style={styles.previewImage}/> : (
                      <View style={styles.pickerContent}>
                         <Ionicons name="document-attach-outline" size={32} color="#0d7377" />
                         <Text style={styles.imagePickerText}>Натисніть, щоб додати</Text>
                      </View>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.submitBtn} onPress={handleVerificationSubmit} disabled={isVerifying}>
                    <Text style={styles.submitBtnText}>{isVerifying ? 'Відправка...' : 'Надіслати на перевірку'}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Telegram-style Bottom Sheet Modal */}
      <Modal visible={pickerModalVisible} transparent animationType="slide" onRequestClose={() => setPickerModalVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setPickerModalVisible(false)}>
          <View style={styles.bottomSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Додати фото</Text>
            
            <TouchableOpacity style={styles.sheetBtn} onPress={() => handlePickImage('camera')}>
              <View style={[styles.sheetIconBox, {backgroundColor: '#e0f2f1'}]}>
                <Ionicons name="camera" size={24} color="#00897b" />
              </View>
              <Text style={styles.sheetBtnText}>Зробити фото</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.sheetBtn} onPress={() => handlePickImage('gallery')}>
              <View style={[styles.sheetIconBox, {backgroundColor: '#e0f2f1'}]}>
                <Ionicons name="images" size={24} color="#0d7377" />
              </View>
              <Text style={styles.sheetBtnText}>Вибрати з галереї</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

const getStyles = (theme: any) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background },
  tabsContainer: { flexDirection: 'row', backgroundColor: theme.card, borderBottomWidth: 1, borderBottomColor: theme.border, elevation: 2 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 15, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  activeTab: { borderBottomColor: theme.primary },
  tabText: { fontSize: 12, marginTop: 4, color: theme.textSecondary, fontWeight: 'bold' },
  activeTabText: { color: theme.primary },
  content: { padding: 20 },
  tabContent: { flex: 1 },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: theme.text, marginBottom: 20 },
  
  // Profile Tab
  profileCard: { backgroundColor: theme.card, padding: 30, borderRadius: 16, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 3, marginBottom: 20 },
  avatarContainer: { width: 80, height: 80, borderRadius: 40, backgroundColor: isDarkMode(theme) ? '#333' : '#e0f2f1', justifyContent: 'center', alignItems: 'center', marginBottom: 15, overflow: 'hidden' },
  avatarImage: { width: 80, height: 80, borderRadius: 40 },
  userName: { fontSize: 22, fontWeight: 'bold', color: theme.text, marginBottom: 5 },
  userEmail: { fontSize: 16, color: theme.textSecondary, marginBottom: 15 },
  roleBadge: { backgroundColor: isDarkMode(theme) ? '#333' : '#e0f2f1', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  roleText: { color: theme.primary, fontWeight: 'bold', fontSize: 12, textTransform: 'uppercase' },
  themeRow: { flexDirection: 'row', backgroundColor: theme.card, padding: 20, borderRadius: 16, justifyContent: 'space-between', alignItems: 'center', marginBottom: 30, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 5, elevation: 2 },
  themeText: { fontSize: 16, color: theme.text, fontWeight: 'bold' },
  logoutBtn: { flexDirection: 'row', backgroundColor: theme.danger, padding: 15, borderRadius: 12, justifyContent: 'center', alignItems: 'center', gap: 10 },
  logoutBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },

  // Bookings Tab
  bookingCard: { backgroundColor: theme.card, padding: 20, borderRadius: 12, marginBottom: 15, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2, borderWidth: 1, borderColor: theme.border },
  bookingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 10 },
  bookingTitle: { fontSize: 16, fontWeight: 'bold', color: theme.text, flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  bookingRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  bookingLabel: { fontSize: 14, color: theme.textSecondary },
  bookingVal: { fontSize: 14, color: theme.text, fontWeight: '500' },
  bookingValPrice: { fontSize: 16, color: theme.primary, fontWeight: 'bold' },
  payBtn: { flexDirection: 'row', backgroundColor: theme.success, padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', gap: 8 },
  payBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  
  // Payment Form Styles
  paymentForm: { backgroundColor: isDarkMode(theme) ? '#2a2a2a' : '#f5f9ff', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: isDarkMode(theme) ? '#444' : '#bbdefb' },
  paymentTitle: { fontWeight: 'bold', fontSize: 16, color: isDarkMode(theme) ? '#fff' : '#0d47a1', marginBottom: 15 },
  paymentLabel: { fontSize: 12, color: theme.textSecondary, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 5 },
  paymentInput: { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, marginBottom: 15, color: theme.text },
  paymentRow: { flexDirection: 'row' },
  paymentActions: { flexDirection: 'row', gap: 10, marginTop: 5 },
  cancelPayBtn: { flex: 1, padding: 12, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cancelPayBtnText: { color: theme.text, fontWeight: 'bold' },
  submitPayBtn: { flex: 2, padding: 12, backgroundColor: theme.primary, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  submitPayBtnText: { color: '#fff', fontWeight: 'bold' },
  googlePayBtn: { flexDirection: 'row', backgroundColor: isDarkMode(theme) ? '#fff' : '#000', padding: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 10, gap: 5 },
  googlePayText: { color: isDarkMode(theme) ? '#000' : '#fff', fontWeight: 'bold', fontSize: 16 },
  emptyContainer: { alignItems: 'center', marginTop: 50 },
  emptyText: { color: theme.textSecondary, fontSize: 16, marginTop: 10 },
  rejectedBox: { marginTop: 15, padding: 10, backgroundColor: isDarkMode(theme) ? '#4a1919' : '#ffebee', borderLeftWidth: 4, borderLeftColor: theme.danger, borderRadius: 4 },
  rejectedTitle: { fontWeight: 'bold', color: isDarkMode(theme) ? '#ff8a80' : '#c62828', marginBottom: 4 },
  rejectedText: { color: isDarkMode(theme) ? '#ff8a80' : '#c62828', fontSize: 14 },

  // Verification Tab
  verificationCard: { backgroundColor: theme.card, padding: 20, borderRadius: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 3 },
  successText: { fontSize: 18, fontWeight: 'bold', color: theme.success, marginTop: 15, textAlign: 'center' },
  pendingText: { fontSize: 18, fontWeight: 'bold', color: '#f39c12', marginTop: 15, textAlign: 'center' },
  subText: { fontSize: 14, color: theme.textSecondary, marginTop: 8, textAlign: 'center' },
  docPreviewBox: { marginTop: 20, width: '100%', alignItems: 'center' },
  docPreviewTitle: { fontSize: 16, fontWeight: 'bold', color: theme.text, marginBottom: 10 },
  docPreviewImage: { width: '100%', height: 200, borderRadius: 12, borderWidth: 1, borderColor: theme.border },
  infoText: { fontSize: 14, color: theme.textSecondary, marginBottom: 20, lineHeight: 20 },
  inputLabel: { fontSize: 14, fontWeight: 'bold', color: theme.text, marginBottom: 8 },
  imagePickerBtn: { height: 150, backgroundColor: isDarkMode(theme) ? '#333' : '#f0fafa', borderRadius: 12, borderWidth: 1, borderColor: theme.primary, borderStyle: 'dashed', justifyContent: 'center', alignItems: 'center', marginBottom: 20, overflow: 'hidden' },
  imagePickerText: { color: theme.primary, fontSize: 16, fontWeight: 'bold' },
  previewImage: { width: '100%', height: '100%' },
  submitBtn: { backgroundColor: theme.primary, padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  submitBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  
  // Telegram-style modal
  pickerContent: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  bottomSheet: { backgroundColor: theme.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 40 },
  sheetHandle: { width: 40, height: 5, backgroundColor: theme.border, borderRadius: 3, alignSelf: 'center', marginBottom: 15 },
  sheetTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: theme.text },
  sheetBtn: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  sheetIconBox: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  sheetBtnText: { fontSize: 16, fontWeight: '500', color: theme.text }
});

const isDarkMode = (theme: any) => theme.background === '#121212';
