"""macOS paketlerini ve Windows zip'ini üretir:  python paket-mac.py <electron-darwin-zip klasörü>

Electron'un resmî macOS arşivi (electron-vX-darwin-arm64.zip / -x64.zip) açılmadan yeniden yazılır: Windows'ta
arşivi açmak .app içindeki sembolik bağları bozduğu için girdiler izinleriyle birlikte kopyalanır, uygulama
dosyaları Contents/Resources/app altına eklenir. Paket imzasızdır; ilk açılışta sağ tık > Aç gerekir.
"""
import os, sys, zipfile, json, time

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'release')
APP_FILES = ['index.html', 'style.css', 'data.js', 'uak.js', 'app.js', 'import.js', 'dosya.js', 'cizelge.js', 'pdf-lib.min.js', 'main.js', 'icon.ico',
             'kriterler.pdf', 'uak-muhendislik.pdf', 'uak-saglik.pdf']
APP_NAME = 'Atama Puani.app'


def mac(src_zip, arch):
    pkg = json.load(open(os.path.join(HERE, 'package.json'), encoding='utf-8'))
    dst = os.path.join(OUT, f'AtamaPuani-macOS-{arch}.zip')
    now = time.localtime()[:6]
    with zipfile.ZipFile(src_zip) as zin, zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zout:
        for info in zin.infolist():
            name = info.filename
            if not name.startswith('Electron.app/'):
                continue  # arşiv kökündeki LICENSE vb. aşağıda ayrıca eklenir
            if name.endswith('Resources/default_app.asar'):
                continue
            new = zipfile.ZipInfo(APP_NAME + name[len('Electron.app'):], info.date_time)
            new.external_attr, new.create_system = info.external_attr, info.create_system
            new.compress_type = zipfile.ZIP_STORED if info.is_dir() or info.file_size == 0 else zipfile.ZIP_DEFLATED
            zout.writestr(new, b'' if info.is_dir() else zin.read(info))
        base = APP_NAME + '/Contents/Resources/app/'
        files = {f: open(os.path.join(HERE, f), 'rb').read() for f in APP_FILES}
        files['package.json'] = json.dumps({k: pkg[k] for k in ('name', 'productName', 'version', 'main')}, ensure_ascii=False, indent=2).encode()
        for f, data in files.items():
            zi = zipfile.ZipInfo(base + f, now)
            zi.external_attr, zi.create_system, zi.compress_type = (0o100644 << 16), 3, zipfile.ZIP_DEFLATED
            zout.writestr(zi, data)
        for extra in ('LICENSE', 'LICENSES.chromium.html'):
            if extra in zin.namelist():
                zi = zipfile.ZipInfo('Electron-' + extra, now)
                zi.external_attr, zi.create_system, zi.compress_type = (0o100644 << 16), 3, zipfile.ZIP_DEFLATED
                zout.writestr(zi, zin.read(extra))
    print(dst, round(os.path.getsize(dst) / 1048576), 'MB')


def windows():
    src = os.path.join(HERE, 'dist', 'AtamaPuani')
    if not os.path.exists(os.path.join(src, 'AtamaPuani.exe')):
        return print('Windows paketi yok; önce "node paket.js" çalıştırın.')
    dst = os.path.join(OUT, 'AtamaPuani-Windows-x64.zip')
    with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for root, _, names in os.walk(src):
            for n in names:
                p = os.path.join(root, n)
                z.write(p, os.path.join('AtamaPuani', os.path.relpath(p, src)))
    print(dst, round(os.path.getsize(dst) / 1048576), 'MB')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    folder = sys.argv[1] if len(sys.argv) > 1 else HERE
    for n in sorted(os.listdir(folder)):
        if n.startswith('electron-v') and '-darwin-' in n and n.endswith('.zip'):
            mac(os.path.join(folder, n), n.rsplit('-', 1)[1][:-4])
    windows()
