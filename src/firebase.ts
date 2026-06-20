import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDocFromServer } from "firebase/firestore";

// Custom Firebase Configuration provided by the user
const firebaseConfig = {
  apiKey: "AIzaSyDOPauzegsgeAy8k31-a-prA5rxigfnkxI",
  authDomain: "auratracker-5b76c.firebaseapp.com",
  projectId: "auratracker-5b76c",
  storageBucket: "auratracker-5b76c.firebasestorage.app",
  messagingSenderId: "897874223490",
  appId: "1:897874223490:web:2cc63e0f15d30226c46f9b"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Operational helper for standard strict Firestore exceptions
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: 'Asmaa',
      email: 'asmouma@aura.tracker'
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Check connectivity on startup
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log("Firestore standard connectivity verified.");
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Please check your Firebase configuration or network status.", error);
    }
  }
}
testConnection();
