# Submarino

Tres amigos en un submarino de chatarra al que se le rompe todo. Bajad al carguero hundido, coged tres cajas y volved a
la superficie sin que os oiga lo que vive ahí abajo.

## [Jugar ahora](https://colladolleraalejandro.github.io/submarino/)

![Los tres tripulantes en la sala de máquinas](capturas/tripulantes.jpg)

## Cómo se juega

- Sois **tres**, cada uno en su ordenador y desde donde sea. Mejor en **Chrome**.
- Uno **crea la sala** y pasa el código (o el enlace) a los otros dos.
- El juego pide el **micro**: os oís dentro del propio juego, sin llamada aparte. **Mejor con cascos.**
- Ratón para mirar, W A S D para andar, clic para pulsar, E para coger y arreglar, M para silenciarte.
- Cada uno empieza en un puesto (SONAR, TIMÓN, MÁQUINAS), pero nadie puede con todo solo: hay que hablar.

## Qué lleva dentro

- **Voz por cercanía.** Se oye más bajo cuanto más lejos está el otro, peor tras un mamparo o una puerta cerrada, y
  llega por la escala si está en otra altura. Para avisar de punta a punta del barco, hay que gritar o ir.
- **El teléfono del buzo.** Uno puede ponerse el traje y salir al mar por la esclusa. Fuera no se le oye por el casco:
  solo por el teléfono del cable, junto al carrete o en el periscopio, con voz de radio vieja. Alguien tiene que
  quedarse al aparato para guiarle.
- **Averías que no paran.** Vías de agua, tuberías que revientan, fusibles que saltan, fuego, una batería que no llega
  para todo y algo fuera que viene al ruido. Si está cerca: apagadlo todo y esperad a oscuras.
- **Tres tripulantes** para elegir (Escafandras, Boyas y Bigotes), que mueven la boca cuando habláis.

![Un buzo fuera, visto por el periscopio](capturas/buzo-fuera.jpg)

![Dentro del traje de buzo, en la esclusa](capturas/buzos.jpg)

![El puesto del sonar](capturas/sonar.jpg)

## Estado

Versión en pruebas: se juega de principio a fin, pero aún se está afinando con partidas de verdad. Si la voz con
alguien no conecta (pasa con algunos routers), sale «sin voz» bajo su nombre y la partida sigue: llamaos por otro lado.

Hecho con [three.js](https://threejs.org/). Todo corre en el navegador; para encontraros usa un servidor público de
mensajes (MQTT) y la voz va directa entre vuestros navegadores.
