import firebaseApp from '@/config/firebaseConfig';
import { getAuth } from 'firebase/auth';

export const auth = getAuth(firebaseApp);
