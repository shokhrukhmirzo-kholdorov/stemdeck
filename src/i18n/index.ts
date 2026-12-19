import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { en } from './en'
import { uz } from './uz'
import { ru } from './ru'
import { useAppStore } from '../store/useAppStore'

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, uz: { translation: uz }, ru: { translation: ru } },
  lng: useAppStore.getState().lang,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export default i18n
