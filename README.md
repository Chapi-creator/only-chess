# Only Chess

![Only Chess](assets/logo.png)

Entrenador de ajedrez **offline para Android**, en español. Juega, recibe correcciones jugada a jugada y convierte tus propios errores en ejercicios para repasar. Todo el análisis corre en el dispositivo con Stockfish: no hay cuentas, servidores ni conexión necesaria.

**Descargar APK:** [última release](https://github.com/Chapi-creator/only-chess/releases/latest)

## Qué hace

- **Partida con coach:** juega contra la máquina y recibe una explicación de cada jugada, con aviso cuando cometes un error o dejas pasar una oportunidad.
- **Análisis completo al terminar:** precisión, nivel estimado (Elo), mejores jugadas, errores y resumen del coach.
- **Retos y academia:** gambitos jugables, tácticas, mates con cada pieza, conceptos paso a paso, aperturas con plan, estructuras y finales.
- **Puzzles de tus errores:** los errores graves de tus partidas se convierten en puzzles que vuelven con repetición espaciada (1, 3, 7, 21 y 45 días).
- **Sesión diaria guiada:** 10–15 minutos con táctica, mate, apertura y un error tuyo, más racha de días.
- **Nivel estimado:** Elo aproximado a partir de tus resultados y tu precisión.
- **PGN:** importa y exporta partidas para llevarlas a otros programas.
- **Copia de seguridad:** exporta e importa todo tu progreso en un archivo JSON para cambiar de móvil o reinstalar.

## Privacidad

La app funciona sin conexión y no envía datos a ningún sitio. El progreso, las partidas y los análisis se guardan en el almacenamiento local del dispositivo. Podés respaldarlos desde **Inicio → Copia de seguridad** y restaurarlos en otro teléfono.

## Tecnología

- [React](https://react.dev/) + [Vite](https://vite.dev/)
- [chess.js](https://github.com/jhlywa/chess.js) para las reglas
- [Stockfish 19 lite](https://stockfishchess.org/) compilado a WebAssembly, incluido en `public/engine`
- [Capacitor](https://capacitorjs.com/) para empaquetar la web como app Android
- Sin backend: todo el estado vive en `localStorage`

## Requisitos

- [Bun](https://bun.sh/) (o Node.js 18+) y Git
- Para el APK: JDK 21 y Android SDK con la plataforma 36 (compileSdk/targetSdk 36, minSdk 24)

## Compilar la web

```bash
bun install
bun run dev       # servidor de desarrollo en http://127.0.0.1:5173
bun run build     # genera dist/
bun run preview   # sirve la build de producción
bun run validate  # comprobaciones de contenido y datos
```

La web es una SPA: se puede publicar `dist/` en cualquier hosting estático.

## Compilar el APK

1. Genera la web y cópiala al proyecto Android:

   ```bash
   bun run build
   bun x cap copy android
   ```

2. Configura la firma de release. Crea `android/keystore.properties` (está en `.gitignore`, **nunca lo subas**) con:

   ```properties
   storeFile=only-chess-release.jks
   storePassword=TU_CONTRASEÑA
   keyAlias=TU_ALIAS
   keyPassword=TU_CONTRASEÑA
   ```

   Y coloca el keystore `only-chess-release.jks` en `android/`. Si no tenés uno, podés generar el par con:

   ```bash
   keytool -genkeypair -v -keystore android/only-chess-release.jks \
     -alias onlychess -keyalg RSA -keysize 2048 -validity 10000
   ```

3. Compila la release:

   ```bash
   cd android
   ./gradlew assembleRelease
   ```

   En Windows, con Git Bash:

   ```bash
   export ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"
   export JAVA_HOME="/c/Program Files/Eclipse Adoptium/jdk-21.0.11.10-hotspot"
   cd android && ./gradlew assembleRelease
   ```

4. El APK firmado queda en `android/app/build/outputs/apk/release/app-release.apk`.

Para probar en un emulador o dispositivo sin firma de release, `./gradlew assembleDebug` genera una build de depuración.

## Instalar la release

1. Descarga el APK desde [Releases](https://github.com/Chapi-creator/only-chess/releases/latest).
2. En el teléfono, permite instalar apps de origen desconocido para el navegador o el gestor de archivos que uses.
3. Abre el archivo `.apk` e instala. Requiere Android 7.0 (API 24) o superior.

Las actualizaciones se instalan encima de la versión anterior y conservan el progreso, siempre que usen la misma firma. Aun así, conviene exportar una copia de seguridad antes de actualizar.

## Estructura

```
src/
  views/        pantallas (Inicio, Jugar, Retos, Academia, Sesión diaria…)
  components/   tablero, entrenador, resolvedor de posiciones, visor de partidas
  lib/          progreso, análisis, Stockfish, PGN, copia de seguridad, racha
  data/         ejercicios, mates, aperturas y contenido de la academia
public/engine/  Stockfish WASM y su licencia
android/        proyecto Capacitor para generar el APK
scripts/        validación de contenido
```

## Licencia

Only Chess se distribuye bajo la **GNU General Public License, versión 3** (GPLv3). El texto completo está en [`LICENSE`](LICENSE).

Esto significa que podés usar, estudiar, modificar y redistribuir el proyecto, incluso comercialmente, siempre que:

- Las versiones modificadas se distribuyan también bajo GPLv3.
- Se mantenga disponible el código fuente correspondiente.
- Se conserve el aviso de licencia y se indiquen los cambios.

El software se entrega **sin garantías**, tal como detalla la licencia.

Se eligió GPLv3 porque **Stockfish**, el motor de análisis incluido compilado a WebAssembly en `public/engine`, también es GPLv3. Su licencia está en [`public/engine/COPYING.txt`](public/engine/COPYING.txt) y su código fuente en [official-stockfish/Stockfish](https://github.com/official-stockfish/Stockfish). Quien redistribuya el APK debe incluir o enlazar tanto el código de esta app como el de Stockfish.
