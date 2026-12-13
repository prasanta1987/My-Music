import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { getFirebaseErrorMessage } from '@/services/playlistDb';

export default function AuthScreen() {
  const { user, signIn, signUp, signOut } = useAuth();

  const [isSignUp, setIsSignUp] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    if (isSignUp && !displayName.trim()) {
      setErrorMsg('Please enter a display name.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignUp) {
        await signUp(email, password, displayName);
      } else {
        await signIn(email, password);
      }
      router.back();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : undefined;
      setErrorMsg(getFirebaseErrorMessage(code));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOut();
      router.back();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => router.back()}
          style={styles.closeBtn}
          accessibilityLabel="Close"
        >
          <Feather name="x" size={24} color="#ffffff" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.body}
      >
        {user ? (
          <View style={styles.card}>
            <Feather name="user-check" size={48} color="#1DB954" />
            <Text style={styles.heading}>Signed In</Text>
            <Text style={styles.profileName}>
              {user.displayName || 'Music Listener'}
            </Text>
            <Text style={styles.profileEmail}>{user.email}</Text>
            <Text style={styles.syncNote}>
              Your playlist is synced with Firebase Realtime Database (`playlist/{user.uid}`).
            </Text>

            <Pressable
              onPress={handleSignOut}
              style={styles.signOutBtn}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Sign Out</Text>
              )}
            </Pressable>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.heading}>
              {isSignUp ? 'Create Account' : 'Sign In'}
            </Text>
            <Text style={styles.subheading}>
              Sync your Hommily playlist across web and your car app.
            </Text>

            {isSignUp && (
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Display Name"
                placeholderTextColor="#7a7a7a"
                style={styles.input}
              />
            )}

            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor="#7a7a7a"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor="#7a7a7a"
              secureTextEntry
              style={styles.input}
            />

            {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

            <Pressable
              onPress={handleSubmit}
              style={styles.primaryBtn}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {isSignUp ? 'Sign Up' : 'Sign In'}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                setIsSignUp((v) => !v);
                setErrorMsg(null);
              }}
              style={styles.switchBtn}
            >
              <Text style={styles.switchText}>
                {isSignUp
                  ? 'Already have an account? Sign In'
                  : "Don't have an account? Create one"}
              </Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#121212',
  },
  topRow: {
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  closeBtn: {
    padding: 8,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: '#1e1e1e',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2e2e36',
    gap: 12,
    alignItems: 'center',
  },
  heading: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
  },
  subheading: {
    color: '#9e9ea7',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    backgroundColor: '#2a2a2a',
    color: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3a3a3a',
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 13,
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: '#6a20c2',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  signOutBtn: {
    width: '100%',
    backgroundColor: '#c0392b',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  switchBtn: {
    paddingVertical: 8,
  },
  switchText: {
    color: '#b48cff',
    fontSize: 14,
    fontWeight: '600',
  },
  profileName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  profileEmail: {
    color: '#a1a1aa',
    fontSize: 14,
  },
  syncNote: {
    color: '#8e8e93',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
});
