import 'react-native-url-polyfill/auto';
import * as SecureStore from 'expo-secure-store';
import { createClient, type SupportedStorage } from '@supabase/supabase-js';
const storage:SupportedStorage={getItem:(key)=>SecureStore.getItemAsync(key),setItem:(key,value)=>SecureStore.setItemAsync(key,value),removeItem:(key)=>SecureStore.deleteItemAsync(key)};
const url=process.env.EXPO_PUBLIC_SUPABASE_URL; const key=process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const configured=Boolean(url&&key&& !url.includes('YOUR_PROJECT')&&!key.startsWith('your_'));
export const supabase=configured?createClient(url!,key!,{auth:{storage,autoRefreshToken:true,persistSession:true,detectSessionInUrl:false}}):null;
