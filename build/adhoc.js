// macOS: Apple Developer sertifikası olmadığı için paket yalnızca "ad-hoc" imzalanır.
// İmza olmadan Apple Silicon (arm64) uygulamayı hiç çalıştırmaz; ad-hoc imzayla ilk açılışta sağ tık > Aç yeterlidir.
const { execFileSync } = require('child_process');
const path = require('path');
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'darwin') return;
  const app = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
};
