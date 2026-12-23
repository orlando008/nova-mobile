# Buzz In

A two-player buzzer for game nights with a host asking the questions. Open `play/buzz-in/`, tap **Start**, and lay the
phone sideways between the players.

- Red has one end of the phone and blue has the other. Each player's whole half is the target.
- The first touch wins. The winning side lights up, the other side goes dark, and the buzzer sounds. Red has a low
  buzzer and blue a higher one. Later touches do nothing.
- **Reset** appears in the middle one second after a buzz and starts the next round. The delay keeps a slap from
  clearing the result.
- The split always follows the long side of the phone, even when rotation is locked in portrait.
- The screen stays awake while playing. Phones that support it also go full screen and vibrate.

There are no scores, timers, questions, or saves. The round rules are in `carts/buzz-in/code.js`, and the page handles
touch, sound, and layout.
