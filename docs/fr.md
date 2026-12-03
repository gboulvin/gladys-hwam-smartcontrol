# HWAM SmartControl

Pilotez et suivez votre poêle à bois HWAM depuis Gladys, en local : l'intégration parle directement au module Wi-Fi SmartControl du poêle, sur votre réseau domestique. Pas de compte, pas de cloud.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **HWAM SmartControl** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Donnez une adresse IP fixe au module SmartControl dans votre box, pour qu'elle ne change pas.
2. Dans l'onglet **Configuration**, saisissez l'**Adresse du poêle** (adresse IP ou nom d'hôte) et, si vous le souhaitez, l'intervalle de rafraîchissement (une minute minimum).
3. Enregistrez, puis cliquez sur **Tester la connexion** : le nom du poêle et la version de son firmware s'affichent.
4. Ouvrez l'onglet **Découverte** et ajoutez le poêle.

## Appareils

Le poêle est un appareil Gladys avec ces fonctionnalités :

- température du poêle, température de la pièce et taux d'oxygène (lecture seule) ;
- niveau de combustion (0 à 5), que vous pouvez modifier ;
- abaissement nocturne, que vous pouvez activer et désactiver ;
- phase de combustion (0 allumage, 1 combustion, 2 braises, 3 veille) ;
- alarme de sécurité, alarme de maintenance et « rechargement nécessaire » (0 ou 1) ;
- temps avant le prochain rechargement, en minutes ;
- un bouton d'**allumage**.

L'identifiant de l'appareil repose sur le nom que le module annonce, pas sur son adresse IP : vous pouvez changer l'adresse plus tard sans perdre l'historique.

## Scènes et tableaux de bord

**Déclencheurs** (quand...) :

- **Alarme de sécurité** : une nouvelle alarme de sécurité est apparue (variable `alarms`) ;
- **Rechargement nécessaire** : le poêle demande du bois (variable `stove_temperature`) ;
- **Phase de combustion changée** : filtre sur la nouvelle phase (variables `phase` et `previous_phase`) ;
- **Poêle injoignable** : le poêle ne répond plus, une fois par coupure.

**Actions** (alors...), chacune renvoie `success` :

- **Lancer l'allumage** ;
- **Régler le niveau de combustion** (0 à 5) ;
- **Abaissement nocturne** : activer ou désactiver ;
- **Mettre le poêle à l'heure** actuelle.

**Widget** : le widget « Poêle » affiche les températures, le niveau de combustion, la phase, les alarmes, la connexion et un bouton d'allumage.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-hwam-smartcontrol/issues).

Si le poêle n'est pas trouvé, vérifiez que Gladys et le module sont sur le même réseau et que l'adresse répond dans un navigateur (`http://<adresse>/get_stove_data`).
