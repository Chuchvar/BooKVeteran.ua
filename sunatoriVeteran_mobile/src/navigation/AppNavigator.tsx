import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme as NavDarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SanatoriumDetailScreen from '../screens/SanatoriumDetailScreen';
import SupportScreen from '../screens/SupportScreen';
import ChatDetailScreen from '../screens/ChatDetailScreen';

import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Нижні вкладки (Головна, Підтримка, Профіль)
function MainTabs() {
  const { theme, isDarkMode } = useTheme();
  return (
    <Tab.Navigator 
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.card,
          borderTopColor: theme.border,
        },
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          if (route.name === 'HomeTab') {
            iconName = focused ? 'business' : 'business-outline';
          } else if (route.name === 'SupportTab') {
            iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
          } else if (route.name === 'ProfileTab') {
            iconName = focused ? 'person' : 'person-outline';
          } else {
            iconName = 'help-circle-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen 
        name="HomeTab" 
        component={HomeScreen} 
        options={{ title: 'Санаторії' }} 
      />
      <Tab.Screen 
        name="SupportTab" 
        component={SupportScreen} 
        options={{ title: 'Підтримка' }} 
      />
      <Tab.Screen 
        name="ProfileTab" 
        component={ProfileScreen} 
        options={{ title: 'Профіль' }} 
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { isDarkMode, theme } = useTheme();

  const customDarkTheme = {
    ...NavDarkTheme,
    colors: {
      ...NavDarkTheme.colors,
      background: theme.background,
      card: theme.card,
      text: theme.text,
      border: theme.border,
      primary: theme.primary,
    },
  };

  const customLightTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      background: theme.background,
      card: theme.card,
      text: theme.text,
      border: theme.border,
      primary: theme.primary,
    },
  };

  return (
    <NavigationContainer theme={isDarkMode ? customDarkTheme : customLightTheme}>
      <Stack.Navigator initialRouteName="Login">
        <Stack.Screen 
          name="Login" 
          component={LoginScreen} 
          options={{ headerShown: false }} 
        />
        <Stack.Screen 
          name="Home" 
          component={MainTabs} 
          options={{ title: 'BookVeteran.ua', headerBackVisible: false, headerTitleAlign: 'center' }} 
        />
        <Stack.Screen 
          name="SanatoriumDetail" 
          component={SanatoriumDetailScreen} 
          options={{ title: 'Деталі санаторію' }} 
        />
        <Stack.Screen 
          name="ChatDetail" 
          component={ChatDetailScreen} 
          options={{ title: 'Чат підтримки', headerBackTitle: 'Назад' }} 
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
