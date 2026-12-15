# devolo Home Control

Pilotez votre centrale devolo Home Control (Z-Wave) depuis Gladys : lampes, prises, thermostats, capteurs et volets.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **devolo Home Control** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Adresse de la centrale** : adresse IP ou nom de la centrale sur votre réseau.
- **E-mail** et **mot de passe mydevolo** : votre compte mydevolo. Il sert une fois, par Internet, à récupérer la clé d'accès locale de la centrale. La lecture et les commandes restent ensuite sur votre réseau local.
- **Identifiant de la centrale** : seulement si votre compte compte plusieurs centrales.
- **Intervalle de lecture** : fréquence de lecture de la centrale (10 à 300 secondes, 30 par défaut). Il n'y a pas de temps réel.
- **Seuil de pile faible** : niveau auquel part le déclencheur « pile faible ».

Enregistrez, puis utilisez **Tester la connexion**.

> Le protocole avec la centrale a été écrit d'après la bibliothèque communautaire utilisée par Home Assistant et n'a pas encore été vérifié sur une vraie centrale. Signalez tout problème.

## Utilisation

Lancez une recherche dans Gladys : un appareil Gladys est créé par appareil devolo, avec les fonctionnalités qu'il remonte :

| Appareil devolo                    | Fonctionnalités Gladys                     |
| ---------------------------------- | ------------------------------------------ |
| Prise, interrupteur                | marche/arrêt, puissance (W), énergie (kWh) |
| Variateur, lampe                   | marche/arrêt, luminosité                   |
| Thermostat                         | température cible, température, pile       |
| Volet                              | position                                   |
| Détecteur de mouvement             | mouvement, luminosité ambiante, pile       |
| Contact porte/fenêtre              | ouverture, pile                            |
| Capteur de température, d'humidité | température, humidité                      |

## Scènes et tableaux de bord

Déclencheurs : **Mouvement détecté**, **Porte ou fenêtre modifiée** (ouverte ou fermée), **Pile faible**, **Centrale injoignable** et **Centrale de nouveau joignable**. Ils partent au changement d'état, pas à chaque lecture.

Actions : **Rafraîchir les appareils devolo** (renvoie le nombre d'appareils) et **Régler un thermostat devolo** (appareil et température en degrés ; la valeur reste dans la plage du thermostat).

Widget **Centrale devolo** : connexion, nombre d'appareils, dernière mise à jour et bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-devolo-home-control/issues).
