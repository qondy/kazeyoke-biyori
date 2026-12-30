import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

// NOTE: Firebase の Web 設定は秘匿情報ではなく、実質的な防御は firestore.rules 側で行う。
// （他のミニアプリと同様に、この値はコミットして良い）
const firebaseConfig = {
  apiKey: 'AIzaSyDBcqjY8iYNx4YN8Ia233hpAam_n2xlMsc',
  authDomain: 'kazeyoke-biyori.firebaseapp.com',
  projectId: 'kazeyoke-biyori',
  storageBucket: 'kazeyoke-biyori.firebasestorage.app',
  messagingSenderId: '1093864029267',
  appId: '1:1093864029267:web:790bcc58b4e48113be9aa6',
};

export const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
