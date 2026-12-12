import { getApp, getApps, initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
    apiKey: 'AIzaSyC9tTQHiJahVHZu00izWbxRPndFEZuevSw',
    authDomain: 'loka-rupa.firebaseapp.com',
    databaseURL: 'https://loka-rupa-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'loka-rupa',
    storageBucket: 'loka-rupa.firebasestorage.app',
    messagingSenderId: '651373811246',
    appId: '1:651373811246:web:448f36d155b8ec361031bf'
};

const firebaseApp = getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig);

export const database = getDatabase(firebaseApp);
export default firebaseApp;
