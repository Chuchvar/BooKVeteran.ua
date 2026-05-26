import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Важливо: для тестування на реальному телефоні замініть цю адресу 
// на IP-адресу вашого комп'ютера (наприклад, http://192.168.1.5:8080/)
// 10.0.2.2 працює лише для віртуального Android-емулятора.
const API_URL = "http://192.168.0.107:8080/";

const instance = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

instance.interceptors.request.use(async (config) => {
  // Замість window.localStorage використовуємо AsyncStorage для мобільних
  const token = await AsyncStorage.getItem("jwt");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

instance.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    if (error.response && error.response.status === 401) {
      await AsyncStorage.removeItem("jwt");
      // Обробка редіректу на логін буде в логіці навігації (React Navigation)
    }
    return Promise.reject(error);
  }
);

export default instance;
