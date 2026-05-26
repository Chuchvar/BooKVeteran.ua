import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, Image, TextInput, ScrollView, Modal, RefreshControl } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { sanatoriumsService, ISanatorium, SpecializationLabels } from '../services/sanatoriums.service';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

export default function HomeScreen({ navigation }: any) {
  const { theme, isDarkMode } = useTheme();
  const styles = getStyles(theme, isDarkMode);
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  
  // Filter States
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [regionFilter, setRegionFilter] = useState<string>('');
  const [specializationFilter, setSpecializationFilter] = useState<string>('');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');

  const { data: regions } = useQuery({
    queryKey: ['regions'],
    queryFn: () => sanatoriumsService.getRegions()
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['sanatoriums', { search: searchQuery || undefined, region: regionFilter || undefined, specialization: specializationFilter || undefined, minPrice: minPrice ? Number(minPrice) : undefined, maxPrice: maxPrice ? Number(maxPrice) : undefined }],
    queryFn: () => sanatoriumsService.getSanatoriums({ 
      search: searchQuery || undefined, 
      region: regionFilter || undefined, 
      specialization: specializationFilter || undefined, 
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      size: 20 
    })
  });

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['sanatoriums'] });
    setRefreshing(false);
  }, [queryClient]);

  const renderItem = ({ item }: { item: ISanatorium }) => {
    const API_URL = "http://192.168.0.107:8080";
    let photoUrl = 'https://images.unsplash.com/photo-1566073771259-6a8506099945?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80';
    if (item.imagePaths && item.imagePaths.length > 0) {
      let rawPath = item.imagePaths[0].replace(/\\/g, '/');
      if (rawPath.includes('localhost')) {
        rawPath = rawPath.replace('localhost', '192.168.0.107');
      }
      if (!rawPath.startsWith('http')) {
        rawPath = `${API_URL}/${rawPath.replace(/^\//, '')}`;
      }
      photoUrl = rawPath;
    }

    return (
      <TouchableOpacity 
        style={styles.card}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('SanatoriumDetail', { id: item.id })}
      >
        <View style={styles.imageContainer}>
          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={styles.image} resizeMode="cover" />
          ) : (
            <View style={[styles.image, styles.placeholder]}>
              <Ionicons name="image-outline" size={40} color="#ccc" />
            </View>
          )}

          <View style={styles.ratingBadges}>
            {!!item.ratingBooking && (
              <View style={[styles.badge, styles.badgeBooking]}>
                <Text style={styles.badgeIcon}>B</Text>
                <Text style={styles.badgeValue}>{item.ratingBooking.toFixed(1)}</Text>
              </View>
            )}
            {!!item.ratingTripAdvisor && (
              <View style={[styles.badge, styles.badgeTrip]}>
                <Text style={styles.badgeIcon}>TA</Text>
                <Text style={styles.badgeValue}>{item.ratingTripAdvisor.toFixed(1)}</Text>
              </View>
            )}
          </View>

          {!!item.discountPercentage && item.discountPercentage > 0 && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>-{item.discountPercentage}%</Text>
            </View>
          )}
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
          <Text style={styles.cardDesc} numberOfLines={2}>
            {item.description || 'Опис санаторію тимчасово відсутній.'}
          </Text>
          
          <View style={styles.cardMeta}>
            {!!item.averageRating && item.averageRating > 0 && (
              <View style={styles.metaItem}>
                <Ionicons name="star" size={14} color="#f39c12" />
                <Text style={styles.metaText}>{item.averageRating.toFixed(1)}/5</Text>
                <Text style={styles.metaSecondary}>({item.reviewCount} відг.)</Text>
              </View>
            )}
            <View style={styles.metaItem}>
              <Ionicons name="location-outline" size={14} color="#666" />
              <Text style={styles.metaText}>{item.region || 'Не вказано'}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="medical-outline" size={14} color="#666" />
              <Text style={styles.metaText} numberOfLines={1}>{item.medicalProfile || 'Загальний'}</Text>
            </View>
          </View>

          <View style={styles.cardFooter}>
            <View style={styles.priceTag}>
              <Text style={styles.priceText}>від </Text>
              <Text style={styles.priceValue}>{item.standardPackagePrice?.toLocaleString() ?? '—'}</Text>
              <Text style={styles.priceText}> грн</Text>
            </View>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => navigation.navigate('SanatoriumDetail', { id: item.id })}
            >
              <Text style={styles.actionButtonText}>Детальніше</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Каталог Санаторіїв</Text>
        <Text style={styles.subtitle}>Знайдіть ідеальне місце для реабілітації та відпочинку</Text>
        
        <View style={styles.searchRow}>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#0d7377" style={styles.searchIcon} />
            <TextInput 
              style={styles.searchInput}
              placeholder="Куди ви хочете поїхати?"
              placeholderTextColor={theme.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setFilterModalVisible(true)}>
            <Ionicons name="options-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {isLoading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0d7377" /></View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>Помилка завантаження даних</Text>
          <Text style={styles.errorSubText}>Перевірте з'єднання з сервером</Text>
        </View>
      ) : (
        <FlatList
          data={data?.content || []}
          keyExtractor={(item: ISanatorium) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0d7377']} />}
          ListEmptyComponent={() => (
            <Text style={styles.emptyText}>За вашими критеріями санаторіїв не знайдено.</Text>
          )}
        />
      )}

      {/* Filter Bottom Sheet Modal */}
      <Modal visible={filterModalVisible} transparent animationType="slide" onRequestClose={() => setFilterModalVisible(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setFilterModalVisible(false)}>
          <View style={styles.bottomSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Фільтри</Text>
            
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.filterSectionTitle}>Регіон</Text>
              <View style={styles.chipsContainer}>
                <TouchableOpacity style={[styles.chip, !regionFilter && styles.chipActive]} onPress={() => setRegionFilter('')}>
                  <Text style={[styles.chipText, !regionFilter && styles.chipTextActive]}>Всі регіони</Text>
                </TouchableOpacity>
                {regions?.map(region => (
                  <TouchableOpacity key={region} style={[styles.chip, regionFilter === region && styles.chipActive]} onPress={() => setRegionFilter(region)}>
                    <Text style={[styles.chipText, regionFilter === region && styles.chipTextActive]}>{region}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterSectionTitle}>Спеціалізація (Профіль лікування)</Text>
              <View style={styles.chipsContainer}>
                <TouchableOpacity style={[styles.chip, !specializationFilter && styles.chipActive]} onPress={() => setSpecializationFilter('')}>
                  <Text style={[styles.chipText, !specializationFilter && styles.chipTextActive]}>Будь-яка</Text>
                </TouchableOpacity>
                {Object.entries(SpecializationLabels).map(([key, label]) => (
                  <TouchableOpacity key={key} style={[styles.chip, specializationFilter === key && styles.chipActive]} onPress={() => setSpecializationFilter(key)}>
                    <Text style={[styles.chipText, specializationFilter === key && styles.chipTextActive]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterSectionTitle}>Ціна (Пакет Стандарт), грн</Text>
              <View style={styles.priceContainer}>
                <View style={styles.priceInputBox}>
                  <Text style={styles.priceLabel}>Від</Text>
                  <TextInput 
                    style={styles.priceInput}
                    placeholder="0"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="numeric"
                    value={minPrice}
                    onChangeText={setMinPrice}
                  />
                </View>
                <Text style={styles.priceDash}>-</Text>
                <View style={styles.priceInputBox}>
                  <Text style={styles.priceLabel}>До</Text>
                  <TextInput 
                    style={styles.priceInput}
                    placeholder="∞"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="numeric"
                    value={maxPrice}
                    onChangeText={setMaxPrice}
                  />
                </View>
              </View>

              <TouchableOpacity style={styles.applyBtn} onPress={() => setFilterModalVisible(false)}>
                <Text style={styles.applyBtnText}>Застосувати</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

const getStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  header: { padding: 20, backgroundColor: theme.card, borderBottomWidth: 1, borderBottomColor: theme.border },
  title: { fontSize: 28, fontWeight: 'bold', color: theme.text, textAlign: 'center', marginBottom: 5 },
  subtitle: { fontSize: 14, color: theme.textSecondary, textAlign: 'center', marginBottom: 15 },
  
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: isDarkMode ? '#2a2a2a' : '#f0fafa', borderRadius: 12, borderWidth: 1, borderColor: isDarkMode ? '#444' : '#b2dfdb', paddingHorizontal: 15, height: 46 },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 16, color: theme.text },
  filterBtn: { width: 46, height: 46, backgroundColor: theme.primary, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  errorText: { color: theme.danger, fontSize: 16, fontWeight: 'bold', marginBottom: 5 },
  errorSubText: { color: theme.textSecondary, fontSize: 14, textAlign: 'center' },
  listContainer: { padding: 15, paddingBottom: 30 },
  emptyText: { textAlign: 'center', color: theme.textSecondary, marginTop: 30, fontSize: 16 },
  
  card: { backgroundColor: theme.card, borderRadius: 16, marginBottom: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 5, borderWidth: 1, borderColor: theme.border },
  imageContainer: { position: 'relative' },
  image: { width: '100%', height: 200, backgroundColor: isDarkMode ? '#333' : '#e0e0e0' },
  placeholder: { justifyContent: 'center', alignItems: 'center' },
  
  ratingBadges: { position: 'absolute', top: 12, left: 12, gap: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeBooking: { backgroundColor: 'rgba(0, 53, 128, 0.9)' },
  badgeTrip: { backgroundColor: 'rgba(0, 128, 64, 0.9)', marginTop: 5 },
  badgeIcon: { color: '#fff', fontSize: 10, fontWeight: 'bold', backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, overflow: 'hidden', marginRight: 5 },
  badgeValue: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  
  discountBadge: { position: 'absolute', top: 12, right: 12, backgroundColor: theme.danger, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  discountText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  
  cardContent: { padding: 18 },
  cardTitle: { fontSize: 20, fontWeight: 'bold', color: theme.text, marginBottom: 8 },
  cardDesc: { fontSize: 14, color: theme.textSecondary, lineHeight: 20, marginBottom: 12 },
  cardMeta: { gap: 6, marginBottom: 16 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  metaText: { fontSize: 13, color: theme.text },
  metaSecondary: { fontSize: 12, color: theme.textSecondary },
  
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 14 },
  priceTag: { flexDirection: 'row', alignItems: 'center' },
  priceText: { fontSize: 14, color: theme.text },
  priceValue: { fontSize: 18, fontWeight: 'bold', color: theme.primary },
  actionButton: { backgroundColor: theme.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  actionButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  bottomSheet: { backgroundColor: theme.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 40, maxHeight: '85%' },
  sheetHandle: { width: 40, height: 5, backgroundColor: theme.border, borderRadius: 3, alignSelf: 'center', marginBottom: 15 },
  sheetTitle: { fontSize: 20, fontWeight: 'bold', marginBottom: 20, textAlign: 'center', color: theme.text },
  filterSectionTitle: { fontSize: 16, fontWeight: 'bold', color: theme.text, marginBottom: 10, marginTop: 10 },
  chipsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 15 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: theme.border, backgroundColor: isDarkMode ? '#2a2a2a' : '#f9f9f9' },
  chipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  chipText: { color: theme.textSecondary, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: 'bold' },
  
  priceContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15 },
  priceInputBox: { flex: 1, backgroundColor: isDarkMode ? '#2a2a2a' : '#f0fafa', borderWidth: 1, borderColor: isDarkMode ? '#444' : '#b2dfdb', borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, height: 46 },
  priceLabel: { color: theme.textSecondary, marginRight: 10 },
  priceInput: { flex: 1, fontSize: 16, color: theme.text },
  priceDash: { marginHorizontal: 15, fontSize: 20, color: theme.textSecondary, fontWeight: 'bold' },
  
  applyBtn: { backgroundColor: theme.primary, padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 20 },
  applyBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});
