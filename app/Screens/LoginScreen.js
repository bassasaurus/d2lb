import SocialSignInCard from '../auth/social/SocialSignInCard';
import { acceptDeviceSession } from '../auth/acceptDeviceSession.mjs';
import { revocations, authOrigin } from '../auth/session';
import { deviceMetadata } from '../auth/deviceMetadata';
import { bindAccountScope } from '../storage/flights';
import FormKeyboardAvoidingView from '../components/FormKeyboardAvoidingView';
import Card from '../components/Card';
import PlatformActionButton from '../components/PlatformActionButton';
import { openPublicDocument } from '../settings/publicDocuments';
import PrimaryActionButton from '../components/PrimaryActionButton';
import FormScrollView from '../components/FormScrollView';
import { useMemo } from 'react';
import React, { useState, useRef } from "react";
import { Alert, Platform, View, StyleSheet, Image, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppTheme } from '../theme/ThemeProvider';
import AppTextInput from "../components/AppTextInput";
import api from "../api/axiosConfig";
import { session } from "../auth/session";
import {useActivity, useAuthSession} from '../context/AppProviders';
import ActivityModal from "../components/ActivityModal";
import { Formik } from "formik";
import * as yup from "yup";
import AppText from "../components/AppText";

function LoginScreen() {
  const { styles: STYLES, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(STYLES), [STYLES]);
  const [passwordSecure, setPasswordSecure] = useState(true);
  const [socialActive, setSocialActive] = useState(false);
  const activity = useActivity();
  const auth = useAuthSession();
  const signingIn = useRef(false);
  const passwordInput = useRef(null);

  const initialValues = {
    username: "",
    password: "",
  };

  const required = "Required";

  let schema = yup.object().shape({
    username: yup.string().email("Valid Email Required").required("Valid Email Required"),
    password: yup.string().required(required),
  });

  const getApiToken = async (values, { setSubmitting, setFieldValue }) => {
    if (signingIn.current) return;
    signingIn.current = true;
    activity.setVisible(true);
    try {
      const expected = session.snapshot();
      const response = await api.post('/api/token-auth/', { ...values, device: deviceMetadata() }, { skipAuth: true });
      await acceptDeviceSession(response.data, expected, {
        bind: (token, accountId) => bindAccountScope(token, accountId, { refreshFlights: true }),
        save: session.signIn,
        revoke: token => revocations.enqueue(authOrigin, token),
      });
      setFieldValue('password', '', false);
    } catch (error) {
      Alert.alert('Unable to sign in', error.response?.status === 400 || error.response?.status === 401
        ? 'Check your email and password and try again.'
        : error.response?.status === 429 ? 'Too many attempts. Please wait before trying again.'
        : error.response ? 'Sign-in could not be completed. Please try again.'
        : error.request ? 'Cannot reach the server. Check your connection and try again.'
        : 'Could not securely save your session. Please try again.');
    } finally {
      signingIn.current = false;
      activity.setVisible(false);
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: STYLES.itemBackground }}>
      <FormKeyboardAvoidingView style={{ flex: 1 }}
        enabled={true}
      >
        <FormScrollView keyboardShouldPersistTaps="handled">
          <View style={styles.container}>
            <View style={{ paddingTop: 64, alignItems: "center" }}>
              <Image
                source={require("../assets/D2LB_LOGO_Dark_top.png")}
                accessibilityLabel="Direct2Logbook"
                resizeMode="contain"
                style={{ width: '100%', maxWidth: 334, height: 77, tintColor: STYLES.text }}
              />
              <View style={{ marginTop: 10 }}>
                <AppText size={18}>No memory items. No limitations.</AppText>
              </View>
            </View>
            <SocialSignInCard disabled={activity.visible} onActive={setSocialActive} />
            <AppText style={{ textAlign: 'center', marginTop: Platform.OS === 'android' ? 0 : 8 }}>Or Use Email</AppText>
            <Card compact style={styles.card}>
              {auth.reason === 'expired' && <AppText>Your session is no longer valid. Sign in again. Your saved offline changes are still on this device.</AppText>}
              <Formik
                validateOnMount={false}
                initialValues={initialValues}
                validationSchema={schema}
                onSubmit={getApiToken}
              >
                {({
                  values,
                  errors,
                  isValid,
                  handleSubmit,
                  isSubmitting,
                  handleChange,
                  handleBlur,
                }) => (
                  <>
                    <AppTextInput
                      style={styles.input}
                      testID="login-email"
                      returnKeyType="next"
                      submitBehavior="submit"
                      onSubmitEditing={() => passwordInput.current?.focus()}
                      placeholder='Email'
                      autoCorrect={false}
                      autoCapitalize={"none"}
                      keyboardType={"default"}
                      clearButtonMode={"while-editing"}
                      onChangeText={handleChange("username")}
                      isValid={errors.username ? false : true}
                      onBlur={handleBlur("username")}
                      value={values.username}
                      autoComplete="username"
                      textContentType="username"
                    ></AppTextInput>
                    {errors.username && <AppText style={styles.errors}>{errors.username}</AppText>}
                    <View style={styles.passwordField}>
                      <AppTextInput
                        style={[styles.input, styles.passwordInput]}
                        testID="login-password"
                        inputRef={passwordInput}
                        returnKeyType="done"
                        placeholder="Password"
                        autoCorrect={false}
                        autoCapitalize="none"
                        onChangeText={handleChange("password")}
                        isValid={!errors.password}
                        textContentType="password"
                        autoComplete="current-password"
                        value={values.password}
                        secureTextEntry={passwordSecure}
                        onBlur={handleBlur("password")}
                      />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={passwordSecure ? 'Show password' : 'Hide password'}
                        onPress={() => setPasswordSecure(secure => !secure)}
                        style={styles.passwordToggle}
                      >
                        <MaterialCommunityIcons name={passwordSecure ? 'eye-outline' : 'eye-off-outline'}
                          size={22} color={STYLES.muted} accessible={false} />
                      </Pressable>
                    </View>
                    {errors.password && <AppText style={styles.errors}>{errors.password}</AppText>}
                    <View style={styles.submit}>
                      <PrimaryActionButton testID="login-submit" title={isSubmitting ? 'Signing in…' : 'Sign In'}
                        disabled={socialActive || !isValid || isSubmitting || !values.username || !values.password}
                        onPress={handleSubmit} />
                    </View>
                  </>
                )}
              </Formik>
            </Card>
            <PlatformActionButton title="Getting Started" variant="link" onPress={() => openPublicDocument('guide', isDark)} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <PlatformActionButton title="Terms" variant="link" onPress={() => openPublicDocument('terms', isDark)} />
              <AppText accessible={false}>|</AppText>
              <PlatformActionButton title="Privacy" variant="link" onPress={() => openPublicDocument('privacy', isDark)} />
            </View>
            <ActivityModal
              visible={activity.visible}
            ></ActivityModal>
          </View>
        </FormScrollView>
      </FormKeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = STYLES => StyleSheet.create({
  container: { flexDirection: "column", marginRight: 10, marginLeft: 10 },
  card: {
    marginTop: 14,
    marginBottom: 8,
    ...Platform.select({ android: { paddingBottom: 6 } }),
  },
  submit: { marginTop: 8 },
  input: { marginTop: 0 },
  passwordField: { marginTop: 8 },
  passwordInput: { paddingRight: 46 },
  passwordToggle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 1,
    width: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errors: {
    color: STYLES.danger,
  },
});

export default LoginScreen;
