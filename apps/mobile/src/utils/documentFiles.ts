import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import type { TFunction } from 'i18next';

export interface PickedDocumentFile {
  uri: string;
  name: string;
  type: string;
  isPdf: boolean;
}

export async function pickImageFile(
  source: 'camera' | 'gallery',
  translate: TFunction,
): Promise<PickedDocumentFile | null> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(
      translate(
        source === 'camera' ? 'documents.cameraPermissionTitle' : 'documents.galleryPermissionTitle',
      ),
      translate(
        source === 'camera'
          ? 'documents.cameraPermissionMessage'
          : 'documents.galleryPermissionMessage',
      ),
    );
    return null;
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  const resized = await ImageManipulator.manipulateAsync(
    asset.uri,
    asset.width > 1600 ? [{ resize: { width: 1600 } }] : [],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
  );
  return {
    uri: resized.uri,
    name: `upload-${Date.now()}.jpg`,
    type: 'image/jpeg',
    isPdf: false,
  };
}
