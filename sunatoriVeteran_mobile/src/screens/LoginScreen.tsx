import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Image } from 'react-native';
import { authService } from '../services/auth.service';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDispatch } from 'react-redux';
import { setUser } from '../redux/slices/authSlice';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { useTheme } from '../context/ThemeContext';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = '82683806631-k8gr6nufv4kmueugp83tgv79nkpemnq9.apps.googleusercontent.com';

export default function LoginScreen({ navigation }: any) {
  const { theme, isDarkMode } = useTheme();
  const styles = getStyles(theme, isDarkMode);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+380');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isVerificationMode, setIsVerificationMode] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const dispatch = useDispatch();

  // Налаштування Google Auth
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_CLIENT_ID,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token } = response.params;
      handleGoogleLogin(id_token);
    } else if (response?.type === 'error') {
      Alert.alert('Помилка', 'Не вдалося авторизуватися через Google');
    }
  }, [response]);

  const handleGoogleLogin = async (idToken: string) => {
    setLoading(true);
    try {
      const data = await authService.googleLogin(idToken);
      if (data && data.token) {
        await AsyncStorage.setItem('jwt', data.token);
        
        const userData = await authService.getUserData();
        dispatch(setUser(userData.user));
        
        navigation.replace('Home');
      } else {
        throw new Error('Токен не отримано');
      }
    } catch (error: any) {
      Alert.alert('Помилка', error?.message || 'Невірні дані');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (isVerificationMode) {
      if (verificationCode.length !== 6) {
        Alert.alert('Помилка', 'Код має містити 6 цифр');
        return;
      }
      setLoading(true);
      try {
        const data = await authService.signupComplete(email, verificationCode);
        if (data && data.token) {
          await AsyncStorage.setItem('jwt', data.token);
          const userData = await authService.getUserData();
          dispatch(setUser(userData.user));
          navigation.replace('Home');
        }
      } catch (error: any) {
        Alert.alert('Помилка', error?.response?.data?.error || 'Невірний код');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email || !password || (!isLoginMode && (!name || !phone))) {
      Alert.alert('Помилка', 'Заповніть всі обов\'язкові поля');
      return;
    }

    setLoading(true);
    try {
      if (isLoginMode) {
        const data = await authService.login({ email, password });
        if (data && data.token) {
          if (rememberMe) {
            await AsyncStorage.setItem('jwt', data.token);
            await AsyncStorage.removeItem('sessionOnly');
          } else {
            await AsyncStorage.setItem('jwt', data.token);
            await AsyncStorage.setItem('sessionOnly', 'true');
          }
          const userData = await authService.getUserData();
          dispatch(setUser(userData.user));
          navigation.replace('Home');
        }
      } else {
        const phoneRegex = /^\+380\d{9}$/;
        if (!phoneRegex.test(phone)) {
          Alert.alert('Помилка', 'Номер телефону має починатися з +380 та містити 9 додаткових цифр');
          setLoading(false);
          return;
        }
        await authService.signup({ name, email, phone, password });
        Alert.alert('Успіх', 'Реєстрація успішна! Введіть код підтвердження, який ми надіслали на ваш email.');
        setIsVerificationMode(true);
      }
    } catch (error: any) {
      Alert.alert('Помилка', error?.response?.data?.error || error?.message || 'Щось пішло не так');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.root} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} bounces={false}>
        <View style={styles.header}>
          <Image source={require('../../assets/icon.png')} style={styles.logoImage} resizeMode="contain" />
          <Text style={styles.title}>
            {isVerificationMode ? 'Підтвердження Email' : isLoginMode ? 'Вхід в систему' : 'Реєстрація'}
          </Text>
          <Text style={styles.subtitle}>
            {isVerificationMode 
              ? 'Введіть код, який ми надіслали на вашу пошту' 
              : isLoginMode 
                ? 'Раді бачити вас знову в BookVeteran.ua' 
                : 'Створіть новий акаунт, щоб приєднатися'}
          </Text>
        </View>

        <View style={styles.formContainer}>
          {isVerificationMode ? (
            <View style={styles.inputGroup}>
              <Ionicons name="keypad-outline" size={20} color="#0d7377" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="6-значний код"
                placeholderTextColor={theme.textSecondary}
                value={verificationCode}
                onChangeText={setVerificationCode}
                keyboardType="number-pad"
                maxLength={6}
              />
            </View>
          ) : (
            <>
              {!isLoginMode && (
            <>
              <View style={styles.inputGroup}>
                <Ionicons name="person-outline" size={20} color="#0d7377" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Ім'я та Прізвище"
                  placeholderTextColor={theme.textSecondary}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Ionicons name="call-outline" size={20} color="#0d7377" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Телефон (+380...)"
                  placeholderTextColor={theme.textSecondary}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </View>
            </>
          )}

          <View style={styles.inputGroup}>
            <Ionicons name="mail-outline" size={20} color="#0d7377" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={theme.textSecondary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Ionicons name="lock-closed-outline" size={20} color="#0d7377" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Пароль"
              placeholderTextColor={theme.textSecondary}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
              <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="#666" />
            </TouchableOpacity>
          </View>

          {isLoginMode && !isVerificationMode && (
            <TouchableOpacity 
              style={styles.rememberContainer} 
              onPress={() => setRememberMe(!rememberMe)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                {rememberMe && <Ionicons name="checkmark" size={14} color="#fff" />}
              </View>
              <Text style={styles.rememberText}>Запам'ятати мене</Text>
            </TouchableOpacity>
          )}

          {/* Закриваючий тег для <> що використовується у формі без верифікації */}
          {!isVerificationMode && <></>}
            </>
          )}

          <TouchableOpacity 
            style={styles.loginBtn} 
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.loginBtnText}>{isVerificationMode ? 'ПІДТВЕРДИТИ КОД' : isLoginMode ? 'УВІЙТИ' : 'СТВОРИТИ АКАУНТ'}</Text>}
          </TouchableOpacity>

          {!isVerificationMode && (
            <>
              <TouchableOpacity style={styles.googleBtn} onPress={() => promptAsync()} disabled={loading}>
                <Ionicons name="logo-google" size={20} color="#333" />
                <Text style={styles.googleBtnText}>Продовжити з Google</Text>
              </TouchableOpacity>

              <View style={styles.switchModeContainer}>
                <Text style={styles.switchModeText}>
                  {isLoginMode ? 'Немає акаунту? ' : 'Вже є акаунт? '}
                </Text>
                <TouchableOpacity onPress={() => setIsLoginMode(!isLoginMode)}>
                  <Text style={styles.switchModeLink}>
                    {isLoginMode ? 'Зареєструватися' : 'Увійти'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const getStyles = (theme: any, isDarkMode: boolean) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  scrollContainer: { flexGrow: 1, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 30, marginTop: 40 },
  logoImage: { width: 80, height: 80, marginBottom: 15, borderRadius: 16 },
  title: { fontSize: 28, fontWeight: 'bold', color: theme.primary, marginBottom: 10, fontFamily: 'sans-serif' },
  subtitle: { fontSize: 16, color: theme.textSecondary, textAlign: 'center', paddingHorizontal: 40 },
  formContainer: { backgroundColor: theme.card, padding: 30, borderRadius: 24, marginHorizontal: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 5 },
  inputGroup: { flexDirection: 'row', alignItems: 'center', backgroundColor: isDarkMode ? '#2a2a2a' : '#f0fafa', borderRadius: 12, borderWidth: 1, borderColor: isDarkMode ? '#444' : '#b2dfdb', marginBottom: 16, paddingHorizontal: 15, height: 50 },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, color: theme.text },
  eyeIcon: { padding: 5 },
  rememberContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 25, marginTop: 5 },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: theme.primary, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  checkboxActive: { backgroundColor: theme.primary },
  rememberText: { color: theme.textSecondary, fontSize: 14 },
  loginBtn: { backgroundColor: theme.primary, borderRadius: 12, height: 50, justifyContent: 'center', alignItems: 'center', marginBottom: 16, shadowColor: theme.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  loginBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold', letterSpacing: 1 },
  googleBtn: { flexDirection: 'row', backgroundColor: isDarkMode ? '#fff' : '#fff', borderRadius: 12, height: 50, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.border, marginBottom: 25 },
  googleBtnText: { color: '#333', fontSize: 16, fontWeight: '600', marginLeft: 10 },
  switchModeContainer: { flexDirection: 'row', justifyContent: 'center' },
  switchModeText: { color: theme.textSecondary, fontSize: 14 },
  switchModeLink: { color: theme.primary, fontSize: 14, fontWeight: 'bold' }
});
