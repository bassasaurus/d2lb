import { Alert, Linking } from 'react-native';
import api from '../api/axiosConfig';
import { publicDocumentURL } from './helpContent.mjs';
export const documentBaseURL = __DEV__ ? api.defaults.baseURL : 'https://direct2logbook.com';
export function openPublicDocument(document, isDark = false) {
  return Linking.openURL(publicDocumentURL(documentBaseURL, document, isDark)).catch(() =>
    Alert.alert('Could Not Open Page', 'Check your connection and try again. You can email support@direct2logbook.com for help.'));
}
