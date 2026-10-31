# Supabase : compte, synchronisation et assistant styliste

1. Crée un projet Supabase et active l’authentification par e-mail et mot de passe.
2. Copie l’URL du projet et la clé `anon` dans le fichier `.env` local, avec les noms de `.env.example`.
3. Exécute les fichiers de `migrations/` dans l’éditeur SQL du projet : le bucket privé des photos et la table `user_data`. Chaque compte ne peut lire que ses propres données.
   Déploie aussi `supabase functions deploy delete-account` (bouton « Supprimer mon compte »).
4. Pour Gemini, ajoute la clé côté serveur avec `supabase secrets set GEMINI_API_KEY`, puis déploie `supabase functions deploy stylist` depuis la racine du dépôt. Ne mets jamais cette clé dans `.env` ni dans l’app.
5. Pour le détourage, ajoute la clé du fournisseur avec `supabase secrets set REMOVE_BG_API_KEY=ta-cle-api`, puis déploie `supabase functions deploy remove-background`. La clé reste côté serveur.
6. Pour l’import d’une photo de tenue et les photos « boutique », déploie `supabase functions deploy analyze-outfit` et `supabase functions deploy product-shot`. Elles utilisent la même clé `GEMINI_API_KEY`. Les modèles se changent sans redéployer l’app avec `supabase secrets set GEMINI_VISION_MODEL=…` (repérage des pièces, par défaut `gemini-3.5-flash-lite`) et `GEMINI_IMAGE_MODEL=…` (création des photos, par défaut `gemini-3.1-flash-lite-image`).
7. Pour la reconnaissance rapide d’un vêtement (formulaire « Nouveau vêtement » et vérification des articles importés), déploie `supabase functions deploy recognize-clothing`. Elle utilise Gemini Flash-Lite (offre gratuite, environ 1 à 4 s) ; le modèle se change avec le secret `GEMINI_RECOGNITION_MODEL`. Sans compte connecté, l’app se rabat sur l’ancien service `EXPO_PUBLIC_RECOGNITION_URL`.
8. Redémarre l’app après avoir ajouté les variables d’environnement.

Quand un compte est connecté, l’app enregistre automatiquement chaque donnée du téléphone (une ligne par clé dans `user_data`) et les photos dans `wardrobe-backups/<id>/photos/`. À la connexion, tout est récupéré sur le téléphone.

E-mails : sans service d’envoi personnel (SMTP), Supabase envoie ses modèles par défaut, en anglais, et seulement quelques e-mails par heure. Une fois le SMTP réglé dans Authentication > Emails, applique les modèles français de `templates/` (déclarés dans `config.toml`).

L’assistant envoie à la fonction `stylist` la question, une liste texte des vêtements et, si disponible, un résumé de la météo. Il ne transmet pas les photos. La fonction exige une session Supabase et appelle Gemini 3.5 Flash-Lite avec une limite de réponse.

Le bouton « Retirer le fond » envoie la photo choisie à la fonction `remove-background` uniquement après confirmation par appui. Cette fonction exige une session Supabase et renvoie un PNG transparent. Le fournisseur remove.bg annonce une migration vers Leonardo.Ai à partir du 1er décembre 2026 : avant cette date, remplacez l’URL et l’adaptateur du fournisseur dans `functions/remove-background/index.ts` si son API change.

Le bouton « Tenue » du Dressing envoie la photo choisie à `analyze-outfit`, qui renvoie chaque pièce repérée (type, couleurs, occasions, position). Pour chaque pièce, `product-shot` demande à Gemini une photo produit sur fond clair, comme sur un site de vente. À l’ajout d’un seul vêtement, la photo boutique est créée automatiquement ; « Garder ma photo » permet de revenir à la photo d’origine. Ces deux fonctions exigent une session Supabase. La création d’images (photos boutique) n’est pas incluse dans l’offre gratuite de Gemini : il faut activer la facturation sur Google AI Studio.
