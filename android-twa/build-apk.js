// Genera el proyecto Android (TWA) de Nuvio y compila un APK firmado.
// Uso: node build-apk.js
// Requiere JDK 17 y Android SDK. La keystore y su contraseña quedan en
// ./keys (NO se commitean: si se pierden no se puede actualizar la app).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const {
  Config, JdkHelper, TwaManifest, TwaGenerator,
  KeyTool, ConsoleLog,
} = require("@bubblewrap/core");

const HOST = "app.nuviostudio.com";
const JDK = process.env.JDK_PATH || "C:\\Program Files\\Microsoft\\jdk-17.0.21.21-hotspot";
const SDK = process.env.ANDROID_SDK || path.join(process.env.LOCALAPPDATA, "Android", "Sdk");
const ROOT = __dirname;
const PROJECT = path.join(ROOT, "project");
const KEYS = path.join(ROOT, "keys");
const KEYSTORE = path.join(KEYS, "nuvio.keystore");
const PASSFILE = path.join(KEYS, "password.txt");
const ALIAS = "nuvio";

(async () => {
  const log = new ConsoleLog("nuvio");
  const config = new Config(JDK, SDK);
  const jdk = new JdkHelper(process, config);
  

  // 1. Keystore
  fs.mkdirSync(KEYS, { recursive: true });
  let password;
  if (fs.existsSync(PASSFILE)) {
    password = fs.readFileSync(PASSFILE, "utf8").trim();
  } else {
    password = crypto.randomBytes(18).toString("base64url");
    fs.writeFileSync(PASSFILE, password);
  }
  const keyTool = new KeyTool(jdk, log);
  if (!fs.existsSync(KEYSTORE)) {
    await keyTool.createSigningKey({
      path: KEYSTORE, alias: ALIAS, password, keypassword: password,
      fullName: "Nuvio", organizationalUnit: "Nuvio", organization: "Nuvio Studio", country: "AR",
    });
  }
  const keyInfo = await keyTool.keyInfo({ path: KEYSTORE, alias: ALIAS, password, keypassword: password });
  const sha256 = keyInfo.fingerprints.get("SHA256");

  // 2. Proyecto TWA a partir del manifest publicado
  const twa = await TwaManifest.fromWebManifest(`https://${HOST}/manifest.json`);
  twa.packageId = "com.nuviostudio.app";
  twa.name = "Nuvio";
  twa.launcherName = "Nuvio";
  twa.host = HOST;
  twa.startUrl = "/";
  twa.appVersionCode = Number(process.env.VERSION_CODE || 1);
  twa.appVersionName = process.env.VERSION_NAME || "1.0.0";
  twa.signingKey = { path: KEYSTORE, alias: ALIAS };
  twa.fingerprints = [{ name: "nuvio", value: sha256 }];
  twa.enableNotifications = true; // avisos de pedidos nuevos (push)
  twa.fallbackType = "customtabs";
  twa.minSdkVersion = 24; // androidbrowserhelper 2.7+ lo exige

  fs.mkdirSync(PROJECT, { recursive: true });
  for (const f of fs.readdirSync(PROJECT)) {
    fs.rmSync(path.join(PROJECT, f), { recursive: true, force: true });
  }
  await twa.saveToFile(path.join(PROJECT, "twa-manifest.json"));
  await new TwaGenerator().createTwaProject(PROJECT, twa, log);

  // 3. Compilar, alinear y firmar
  // GradleWrapper de bubblewrap no encuentra gradlew.bat en Windows: lo corremos
  // directo, sin daemon (el daemon deja archivos bloqueados para la próxima corrida).
  require("child_process").execSync(`"${path.join(PROJECT, "gradlew.bat")}" assembleRelease --no-daemon`, {
    cwd: PROJECT, stdio: "inherit",
    env: { ...process.env, JAVA_HOME: JDK, ANDROID_HOME: SDK },
  });
  const unsigned = path.join(PROJECT, "app", "build", "outputs", "apk", "release", "app-release-unsigned.apk");
  const aligned = path.join(PROJECT, "app-release-aligned.apk");
  const out = path.join(ROOT, "nuvio.apk");
  // zipalign/apksigner directos (los wrappers de bubblewrap rompen con espacios en la ruta).
  const bt = path.join(SDK, "build-tools", "36.1.0");
  const { execFileSync } = require("child_process");
  execFileSync(path.join(bt, "zipalign.exe"), ["-f", "-p", "4", unsigned, aligned], { stdio: "inherit" });
  execFileSync(path.join(JDK, "bin", "java.exe"), [
    "-jar", path.join(bt, "lib", "apksigner.jar"), "sign",
    "--ks", KEYSTORE, "--ks-key-alias", ALIAS,
    "--ks-pass", `pass:${password}`, "--key-pass", `pass:${password}`,
    "--out", out, aligned,
  ], { stdio: "inherit" });

  // 4. assetlinks.json para que el APK abra sin barra de URL
  const assetlinks = [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: twa.packageId, sha256_cert_fingerprints: [sha256] },
  }];
  fs.writeFileSync(path.join(ROOT, "assetlinks.json"), JSON.stringify(assetlinks, null, 2));

  console.log("\nAPK listo:", out);
  console.log("SHA256:", sha256);
})().catch((e) => { console.error(e); process.exit(1); });
