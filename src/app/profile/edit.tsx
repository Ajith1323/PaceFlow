import { router } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View, type TextInput } from 'react-native';

type InputRef = ComponentRef<typeof TextInput>;

import { AppText, Button, Card, Screen, ScreenHeader, Segmented, TextField } from '@/components/ui';
import { useProfileStore } from '@/data/stores/profileStore';
import { useSettingsStore } from '@/data/stores/settingsStore';
import {
  convertFormUnits,
  parseProfileForm,
  profileToFormValues,
  type ProfileFormErrors,
  type ProfileFormValues,
} from '@/domain/forms/profileForm';
import { FITNESS_LEVEL_LABELS, type FitnessLevel } from '@/domain/models/profile';
import type { UnitSystem } from '@/domain/models/settings';
import { confirmAction } from '@/lib/confirm';
import { useTheme } from '@/theme/ThemeProvider';

const LEVELS = (Object.keys(FITNESS_LEVEL_LABELS) as FitnessLevel[]).map((value) => ({
  value,
  label: FITNESS_LEVEL_LABELS[value],
}));

export default function EditProfileScreen() {
  const { spacing } = useTheme();
  const profile = useProfileStore((s) => s.profile);
  const save = useProfileStore((s) => s.save);
  const savedUnits = useSettingsStore((s) => s.settings.units);
  const updateSettings = useSettingsStore((s) => s.update);

  // Units can be switched while editing; values are converted, not reinterpreted.
  const [units, setUnits] = useState<UnitSystem>(savedUnits);
  const initial = useMemo(() => profileToFormValues(profile, savedUnits), [profile, savedUnits]);
  const [values, setValues] = useState<ProfileFormValues>(initial);
  const [errors, setErrors] = useState<ProfileFormErrors>({});

  const ageRef = useRef<InputRef>(null);
  const weightRef = useRef<InputRef>(null);
  const heightRef = useRef<InputRef>(null);
  const inchesRef = useRef<InputRef>(null);

  const isDirty = JSON.stringify(values) !== JSON.stringify(initial) || units !== savedUnits;

  const set = <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    // Clear a field's error as soon as the user edits it.
    const field = key === 'heightCm' || key === 'heightFeet' || key === 'heightInches' ? 'height' : key;
    setErrors((e) => (field in e ? { ...e, [field]: undefined } : e));
  };

  const switchUnits = (next: UnitSystem) => {
    if (next === units) return;
    setValues((v) => convertFormUnits(v, units, next));
    setErrors((e) => ({ ...e, weight: undefined, height: undefined }));
    setUnits(next);
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  const onCancel = () => {
    if (!isDirty) return close();
    confirmAction({
      title: 'Discard changes?',
      message: 'Your edits to the profile will be lost.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      destructive: true,
      onConfirm: close,
    });
  };

  const onSave = () => {
    const result = parseProfileForm(values, units);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const saved = save(result.profile);
    if (!saved.ok) {
      Alert.alert('Could not save profile', saved.errors.join('\n'));
      return;
    }
    if (units !== savedUnits) updateSettings({ units });
    close();
  };

  const weightUnit = units === 'metric' ? 'kg' : 'lb';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <ScreenHeader
          title="Edit profile"
          onBack={onCancel}
          right={<Button label="Save" size="md" onPress={onSave} disabled={!isDirty} />}
        />

        <Card style={{ gap: spacing.lg }}>
          <TextField
            label="Name"
            value={values.displayName}
            onChangeText={(t) => set('displayName', t)}
            error={errors.displayName}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="nickname"
            maxLength={40}
            returnKeyType="next"
            onSubmitEditing={() => ageRef.current?.focus()}
          />
          <Segmented<FitnessLevel>
            label="Fitness level"
            value={values.fitnessLevel}
            options={LEVELS}
            onChange={(v) => set('fitnessLevel', v)}
          />
        </Card>

        <Card style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="subheading">Body details</AppText>
            <AppText variant="caption" color="textSubtle">
              Optional. Used only on this device to estimate calories more accurately. Leave blank to skip.
            </AppText>
          </View>

          <Segmented<UnitSystem>
            label="Units"
            value={units}
            onChange={switchUnits}
            options={[
              { value: 'metric', label: 'Metric (kg, cm)' },
              { value: 'imperial', label: 'Imperial (lb, ft)' },
            ]}
          />

          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <TextField
              ref={ageRef}
              flex={1}
              label="Age"
              value={values.age}
              onChangeText={(t) => set('age', t)}
              error={errors.age}
              keyboardType="number-pad"
              suffix="yrs"
              maxLength={3}
              returnKeyType="next"
              onSubmitEditing={() => weightRef.current?.focus()}
            />
            <TextField
              ref={weightRef}
              flex={1}
              label="Weight"
              value={values.weight}
              onChangeText={(t) => set('weight', t)}
              error={errors.weight}
              keyboardType="decimal-pad"
              suffix={weightUnit}
              maxLength={6}
              returnKeyType="next"
              onSubmitEditing={() => heightRef.current?.focus()}
            />
          </View>

          {units === 'metric' ? (
            <TextField
              ref={heightRef}
              label="Height"
              value={values.heightCm}
              onChangeText={(t) => set('heightCm', t)}
              error={errors.height}
              keyboardType="decimal-pad"
              suffix="cm"
              maxLength={5}
            />
          ) : (
            <View style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <TextField
                  ref={heightRef}
                  flex={1}
                  label="Height"
                  value={values.heightFeet}
                  onChangeText={(t) => set('heightFeet', t)}
                  keyboardType="number-pad"
                  suffix="ft"
                  maxLength={1}
                  returnKeyType="next"
                  onSubmitEditing={() => inchesRef.current?.focus()}
                />
                <TextField
                  ref={inchesRef}
                  flex={1}
                  label=" "
                  accessibilityLabel="Height, inches"
                  value={values.heightInches}
                  onChangeText={(t) => set('heightInches', t)}
                  keyboardType="number-pad"
                  suffix="in"
                  maxLength={2}
                />
              </View>
              {errors.height && (
                <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
                  {errors.height}
                </AppText>
              )}
            </View>
          )}
        </Card>

        <Button label="Save profile" icon="checkmark" size="lg" onPress={onSave} disabled={!isDirty} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
