import { Alert } from 'react-native';

/** Sans compte, on peut regarder l'app mais pas enregistrer d'infos ni importer de photos. */
export function askToSignIn(onSignIn: () => void) {
  Alert.alert(
    'Connecte-toi pour enregistrer',
    'Sans compte, tu peux découvrir l’app, mais pas enregistrer tes infos ni importer de photos.',
    [{ text: 'Annuler', style: 'cancel' }, { text: 'Se connecter', onPress: onSignIn }],
  );
}
