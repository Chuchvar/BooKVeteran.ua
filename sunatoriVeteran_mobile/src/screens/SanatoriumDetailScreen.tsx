import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import DateTimePicker from '@react-native-community/datetimepicker';
import { sanatoriumsService, IReview } from '../services/sanatoriums.service';
import { bookingService } from '../services/booking.service';
import { authService } from '../services/auth.service';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';

const PACKAGE_DESCRIPTIONS = {
    STANDARD: "Базове проживання, 3-разове харчування та 1-2 лікувальні процедури на день.",
    PREMIUM: "Покращена кімната, спеціалізоване меню та необмежений пакет індивідуальних процедур.",
    REHABILITATION: "Інтенсивна терапія, супровід лікаря-реабілітолога 24/7 та профільне медичне обладнання."
};

export default function SanatoriumDetailScreen({ route }: any) {
  const { theme, isDarkMode } = useTheme();
  const styles = getStyles(theme, isDarkMode);
  const { id } = route.params;
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();

  const [filterRating, setFilterRating] = useState<number | null>(null);

  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [showCheckInPicker, setShowCheckInPicker] = useState(false);
  const [showCheckOutPicker, setShowCheckOutPicker] = useState(false);

  const [packageType, setPackageType] = useState<'STANDARD' | 'PREMIUM' | 'REHABILITATION'>('STANDARD');
  const [guestsCount, setGuestsCount] = useState('1');
  const [message, setMessage] = useState('');

  const [rating, setRating] = useState(5);
  const [commentText, setCommentText] = useState('');

  const { data: sanatorium, isLoading } = useQuery({
    queryKey: ['sanatorium', id],
    queryFn: () => sanatoriumsService.getSanatoriumById(id)
  });

  const { data: reviews } = useQuery({
    queryKey: ['reviews', id],
    queryFn: () => sanatoriumsService.getReviews(id)
  });

  const { data: userData } = useQuery({
    queryKey: ['userData'],
    queryFn: () => authService.getUserData(),
  });

  useEffect(() => {
      if (sanatorium) {
          if (sanatorium.hasStandardPackage !== false) setPackageType('STANDARD');
          else if (sanatorium.hasPremiumPackage !== false) setPackageType('PREMIUM');
          else if (sanatorium.hasRehabilitationPackage !== false) setPackageType('REHABILITATION');
      }
  }, [sanatorium]);

  const createBookingMutation = useMutation({
    mutationFn: (formData: FormData) => bookingService.createBooking(formData),
    onSuccess: () => {
      Alert.alert('Успіх', 'Ваша заявка на бронювання прийнята!');
      navigation.navigate('Home', { screen: 'ProfileTab' });
    },
    onError: (err: any) => {
      Alert.alert('Помилка', err.message || 'Виникла помилка');
    }
  });

  const createReviewMutation = useMutation({
    mutationFn: () => sanatoriumsService.createReview(id, { rating, commentText }),
    onSuccess: () => {
      Alert.alert('Дякуємо', 'Ваш відгук успішно додано!');
      setCommentText('');
      setRating(5);
      queryClient.invalidateQueries({ queryKey: ['reviews', id] });
    },
    onError: (err: any) => {
      Alert.alert('Помилка', err.message || 'Виникла помилка');
    }
  });

  const onCheckInChange = (event: any, selectedDate?: Date) => {
    setShowCheckInPicker(false);
    if (selectedDate) setCheckInDate(selectedDate.toISOString().split('T')[0]);
  };
  
  const onCheckOutChange = (event: any, selectedDate?: Date) => {
    setShowCheckOutPicker(false);
    if (selectedDate) setCheckOutDate(selectedDate.toISOString().split('T')[0]);
  };

  if (isLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={theme.primary} /></View>;
  }

  if (!sanatorium) {
    return <View style={styles.center}><Text>Санаторій не знайдено</Text></View>;
  }

  const API_URL = "http://192.168.0.107:8080";
  let photoUrl = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80';
  if (sanatorium.imagePaths && sanatorium.imagePaths.length > 0) {
    let rawPath = sanatorium.imagePaths[0].replace(/\\/g, '/');
    if (rawPath.includes('localhost')) {
      rawPath = rawPath.replace('localhost', '192.168.0.107');
    }
    if (!rawPath.startsWith('http')) {
      rawPath = `${API_URL}/${rawPath.replace(/^\//, '')}`;
    }
    photoUrl = rawPath;
  }

  const filteredReviews = reviews 
    ? (filterRating ? reviews.filter((r: IReview) => r.rating === filterRating) : reviews)
    : [];

  const calculatePricing = () => {
      let pricePerDay = sanatorium?.standardPackagePrice || 500;
      if (packageType === 'PREMIUM') pricePerDay = sanatorium?.premiumPackagePrice || 800;
      if (packageType === 'REHABILITATION') pricePerDay = sanatorium?.rehabilitationPackagePrice || 1200;

      let days = 1;
      if (checkInDate && checkOutDate) {
          const start = new Date(checkInDate);
          const end = new Date(checkOutDate);
          days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 3600 * 24));
          if (days <= 0 || isNaN(days)) days = 1;
      }

      const guests = parseInt(guestsCount) || 1;
      const basePrice = days * pricePerDay * guests;
      const isVerified = userData?.user?.verificationStatus === 'APPROVED';
      const discountPercentage = isVerified ? (sanatorium?.discountPercentage || 0) : 0;
      let finalPrice = basePrice * (1 - (discountPercentage / 100));
      if (finalPrice < 0) finalPrice = 0;

      return { basePrice, finalPrice, discountPercentage, days, guests };
  };

  const pricing = calculatePricing();

  const handleBooking = () => {
    if (!userData) {
      Alert.alert('Помилка', 'Спочатку увійдіть у свій акаунт');
      return;
    }
    if (!checkInDate || !checkOutDate) {
      Alert.alert('Увага', 'Вкажіть дати заїзду та виїзду');
      return;
    }

    const formData = new FormData();
    formData.append('sanatoriumId', id.toString());
    formData.append('checkInDate', checkInDate);
    formData.append('checkOutDate', checkOutDate);
    formData.append('packageType', packageType);
    formData.append('guestsCount', (parseInt(guestsCount) || 1).toString());
    if (message) formData.append('message', message);

    createBookingMutation.mutate(formData);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} bounces={false}>
        <View style={styles.imageContainer}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.image} />
          ) : (
            <View style={[styles.image, styles.placeholder]}><Ionicons name="image-outline" size={40} color="#ccc" /></View>
          )}
        </View>
        
        <View style={styles.content}>
          <Text style={styles.name}>{sanatorium.name}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={16} color="#0d7377" />
            <Text style={styles.region}>{sanatorium.region} | {sanatorium.address}</Text>
          </View>
          
          {sanatorium.averageRating && sanatorium.averageRating > 0 ? (
             <View style={styles.ratingRow}>
               <Ionicons name="star" size={20} color="#f39c12" />
               <Text style={styles.ratingText}>{sanatorium.averageRating.toFixed(1)}/5 ({sanatorium.reviewCount} відгуків)</Text>
             </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🏥 Профіль лікування</Text>
            <Text style={styles.text}>{sanatorium.medicalProfile}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>ℹ️ Опис</Text>
            <Text style={styles.text}>{sanatorium.description}</Text>
          </View>
          
          <View style={styles.priceContainer}>
            {sanatorium.standardPackagePrice && (
              <View style={styles.priceItem}>
                <Text style={styles.priceLabel}>Стандарт</Text>
                <Text style={styles.priceValue}>{sanatorium.standardPackagePrice} ₴</Text>
              </View>
            )}
            {sanatorium.premiumPackagePrice && (
              <View style={styles.priceItem}>
                <Text style={styles.priceLabel}>Преміум</Text>
                <Text style={styles.priceValue}>{sanatorium.premiumPackagePrice} ₴</Text>
              </View>
            )}
            {sanatorium.rehabilitationPackagePrice && (
              <View style={styles.priceItem}>
                <Text style={styles.priceLabel}>Реабілітація</Text>
                <Text style={styles.priceValue}>{sanatorium.rehabilitationPackagePrice} ₴</Text>
              </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>📅 Бронювання</Text>
            {sanatorium.availableRooms !== undefined && sanatorium.availableRooms <= 0 ? (
                <Text style={styles.textWarning}>На жаль, усі кімнати зайняті.</Text>
            ) : (
                <>
                  <Text style={styles.label}>Дата заїзду</Text>
                  <TouchableOpacity onPress={() => setShowCheckInPicker(true)} style={styles.datePickerBtn}>
                    <Text style={styles.datePickerText}>{checkInDate || "Натисніть щоб обрати"}</Text>
                  </TouchableOpacity>
                  {showCheckInPicker && (
                    <DateTimePicker value={checkInDate ? new Date(checkInDate) : new Date()} mode="date" display="default" onChange={onCheckInChange} minimumDate={new Date()} />
                  )}
                  
                  <Text style={styles.label}>Дата виїзду</Text>
                  <TouchableOpacity onPress={() => setShowCheckOutPicker(true)} style={styles.datePickerBtn}>
                    <Text style={styles.datePickerText}>{checkOutDate || "Натисніть щоб обрати"}</Text>
                  </TouchableOpacity>
                  {showCheckOutPicker && (
                    <DateTimePicker value={checkOutDate ? new Date(checkOutDate) : new Date()} mode="date" display="default" onChange={onCheckOutChange} minimumDate={checkInDate ? new Date(checkInDate) : new Date()} />
                  )}
                  
                  <Text style={styles.label}>Пакет послуг</Text>
                  <View style={styles.packageSelectRow}>
                    <TouchableOpacity style={[styles.packageBtn, packageType === 'STANDARD' && styles.packageBtnActive]} onPress={() => setPackageType('STANDARD')}>
                      <Text style={[styles.packageBtnText, packageType === 'STANDARD' && styles.packageBtnTextActive]}>Стандарт</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.packageBtn, packageType === 'PREMIUM' && styles.packageBtnActive]} onPress={() => setPackageType('PREMIUM')}>
                      <Text style={[styles.packageBtnText, packageType === 'PREMIUM' && styles.packageBtnTextActive]}>Преміум</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.packageBtn, packageType === 'REHABILITATION' && styles.packageBtnActive]} onPress={() => setPackageType('REHABILITATION')}>
                      <Text style={[styles.packageBtnText, packageType === 'REHABILITATION' && styles.packageBtnTextActive]}>Реабілітація</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.packageDescription}>{PACKAGE_DESCRIPTIONS[packageType]}</Text>
                  
                  <Text style={styles.label}>Кількість гостей</Text>
                  <TextInput style={styles.input} placeholder="1" keyboardType="numeric" value={guestsCount} onChangeText={setGuestsCount} />
                  
                  <Text style={styles.label}>Коментар</Text>
                  <TextInput style={[styles.input, { height: 80 }]} multiline placeholder="Побажання..." value={message} onChangeText={setMessage} />

                  <View style={styles.priceInfo}>
                    {pricing.discountPercentage > 0 && (
                      <Text style={styles.discountText}>Знижка ветерана: {pricing.discountPercentage}%</Text>
                    )}
                    <Text style={styles.finalPriceText}>Орієнтовна вартість: {pricing.finalPrice} ₴</Text>
                  </View>

                  <TouchableOpacity style={styles.bookBtn} onPress={handleBooking} disabled={createBookingMutation.isPending}>
                    <Text style={styles.bookBtnText}>{createBookingMutation.isPending ? 'Завантаження...' : 'Забронювати'}</Text>
                  </TouchableOpacity>
                </>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>💬 Відгуки</Text>
            
            {userData?.user ? (
              <View style={styles.addReviewForm}>
                <Text style={styles.label}>Ваша оцінка:</Text>
                <View style={styles.starSelectRow}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <TouchableOpacity key={star} onPress={() => setRating(star)}>
                      <Ionicons name={star <= rating ? "star" : "star-outline"} size={35} color="#f39c12" />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput style={[styles.input, { height: 80, marginTop: 10 }]} multiline placeholder="Напишіть відгук..." placeholderTextColor={theme.textSecondary} value={commentText} onChangeText={setCommentText} />
                <TouchableOpacity style={[styles.bookBtn, { marginTop: 15, marginBottom: 20 }]} onPress={() => createReviewMutation.mutate()} disabled={createReviewMutation.isPending || !commentText}>
                  <Text style={styles.bookBtnText}>{createReviewMutation.isPending ? 'Відправка...' : 'Залишити відгук'}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={[styles.textWarning, { marginBottom: 20 }]}>Щоб залишити відгук, потрібно увійти.</Text>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
              <TouchableOpacity style={[styles.filterBtn, !filterRating && styles.filterBtnActive]} onPress={() => setFilterRating(null)}>
                <Text style={[styles.filterText, !filterRating && styles.filterTextActive]}>Всі</Text>
              </TouchableOpacity>
              {[5, 4, 3, 2, 1].map(stars => (
                <TouchableOpacity key={stars} style={[styles.filterBtn, filterRating === stars && styles.filterBtnActive]} onPress={() => setFilterRating(stars)}>
                  <Text style={[styles.filterText, filterRating === stars && styles.filterTextActive]}>{stars}★</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {filteredReviews.length > 0 ? (
              filteredReviews.map((review: IReview) => (
                <View key={review.id} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewUser}>{review.userName}</Text>
                    <Text style={styles.reviewDate}>{new Date(review.createdAt).toLocaleDateString()}</Text>
                  </View>
                  <Text style={styles.reviewStars}>{'★'.repeat(review.rating).padEnd(5, '☆')}</Text>
                  <Text style={styles.reviewText}>{review.commentText}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.text}>Відгуків поки немає.</Text>
            )}
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const getStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background },
  imageContainer: { position: 'relative' },
  image: { width: '100%', height: 300, backgroundColor: isDarkMode ? '#333' : '#e0e0e0' },
  placeholder: { justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20, marginTop: -20, backgroundColor: theme.background, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  name: { fontSize: 26, fontWeight: 'bold', marginBottom: 10, color: theme.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 5 },
  region: { fontSize: 16, color: theme.textSecondary },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 8 },
  ratingText: { fontSize: 16, fontWeight: 'bold', color: '#f39c12' },
  card: { backgroundColor: theme.card, padding: 20, borderRadius: 12, marginBottom: 15, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2, borderWidth: 1, borderColor: theme.border },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, color: theme.primary },
  text: { fontSize: 16, color: theme.text, lineHeight: 24 },
  textWarning: { fontSize: 16, color: theme.danger, fontWeight: 'bold' },
  priceContainer: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 10, marginBottom: 30, flexWrap: 'wrap' },
  priceItem: { minWidth: '30%', flex: 1, backgroundColor: theme.card, padding: 15, borderRadius: 12, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2, borderWidth: 1, borderColor: isDarkMode ? '#333' : '#e0f2f1' },
  priceLabel: { fontSize: 14, color: theme.textSecondary, marginBottom: 5 },
  priceValue: { fontSize: 18, fontWeight: 'bold', color: theme.primary },
  label: { fontSize: 14, color: theme.textSecondary, marginBottom: 5, marginTop: 10, fontWeight: '500' },
  input: { backgroundColor: isDarkMode ? '#2a2a2a' : '#f9f9f9', borderWidth: 1, borderColor: theme.border, borderRadius: 8, padding: 12, fontSize: 16, color: theme.text },
  datePickerBtn: { backgroundColor: isDarkMode ? '#2a2a2a' : '#f9f9f9', borderWidth: 1, borderColor: theme.border, borderRadius: 8, padding: 14 },
  datePickerText: { fontSize: 16, color: theme.text },
  packageSelectRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 5 },
  packageBtn: { paddingVertical: 10, paddingHorizontal: 15, borderRadius: 8, borderWidth: 1, borderColor: theme.border, backgroundColor: isDarkMode ? '#2a2a2a' : '#f9f9f9' },
  packageBtnActive: { borderColor: theme.primary, backgroundColor: isDarkMode ? '#1a3a3a' : '#e0f2f1' },
  packageBtnText: { color: theme.textSecondary, fontWeight: '500' },
  packageBtnTextActive: { color: theme.primary, fontWeight: 'bold' },
  packageDescription: { fontSize: 13, color: theme.textSecondary, marginTop: 10, fontStyle: 'italic', lineHeight: 18 },
  priceInfo: { marginTop: 15, marginBottom: 15, backgroundColor: isDarkMode ? '#1a3a3a' : '#e0f2f1', padding: 15, borderRadius: 8 },
  discountText: { color: theme.primary, fontWeight: 'bold', marginBottom: 5 },
  finalPriceText: { fontSize: 18, fontWeight: 'bold', color: theme.text },
  bookBtn: { backgroundColor: theme.primary, padding: 15, borderRadius: 8, alignItems: 'center' },
  bookBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  addReviewForm: { borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 15, marginBottom: 15 },
  starSelectRow: { flexDirection: 'row', gap: 5, marginTop: 5 },
  filterScroll: { flexDirection: 'row', marginBottom: 15 },
  filterBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: theme.border, marginRight: 10, backgroundColor: theme.card },
  filterBtnActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  filterText: { color: theme.textSecondary, fontWeight: 'bold' },
  filterTextActive: { color: '#fff' },
  reviewCard: { paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: theme.border },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  reviewUser: { fontWeight: 'bold', fontSize: 16, color: theme.text },
  reviewDate: { color: theme.textSecondary, fontSize: 12 },
  reviewStars: { color: '#f39c12', marginBottom: 8, fontSize: 16 },
  reviewText: { color: theme.textSecondary, fontSize: 15, lineHeight: 22 },
});
