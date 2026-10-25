<?php
namespace Digiter\BuilderStudio;
if (!defined('ABSPATH')) { exit; }

/** Read a bounded ZIP without extracting archive-supplied paths or executing files.
 * ZipArchive is optional. PharData reads data ZIPs only; PclZip is WordPress's
 * bundled last fallback. Neither metadata deserialization nor extractTo is used.
 */
final class AudioPackArchive {
    private mixed $archive = null;
    private string $engine;
    private array $entries = [];

    public static function engine(): string {
        if (class_exists('ZipArchive')) { return 'ZipArchive'; }
        if (class_exists('PharData') && extension_loaded('zlib')) { return 'PharData'; }
        if (function_exists('gzinflate') && (class_exists('PclZip') || is_readable(ABSPATH . 'wp-admin/includes/class-pclzip.php'))) { return 'PclZip'; }
        return '';
    }

    public function __construct(string $path) {
        $this->engine = self::engine();
        if (!$this->engine) { throw new \RuntimeException('No ZIP reader is available. Enable PHP ZIP, or Phar with zlib.'); }
        if (!is_file($path) || filesize($path) < 22 || filesize($path) > 41943040 || file_get_contents($path, false, null, 0, 4) !== "PK\x03\x04") {
            throw new \RuntimeException('The downloaded file is not a supported ZIP archive (or exceeds 40 MB).');
        }
        if ($this->engine === 'ZipArchive') {
            $this->archive = new \ZipArchive();
            if ($this->archive->open($path) !== true) { throw new \RuntimeException('The ZIP archive is damaged or incomplete.'); }
            if ($this->archive->numFiles > 4000) { throw new \RuntimeException('The ZIP archive contains too many files.'); }
            for ($i = 0; $i < $this->archive->numFiles; $i++) {
                $s = $this->archive->statIndex($i);
                if (!is_array($s)) { throw new \RuntimeException('The ZIP directory cannot be read.'); }
                $opsys = 0; $attr = 0;
                $link = $this->archive->getExternalAttributesIndex($i, $opsys, $attr) && (($attr >> 16) & 0170000) === 0120000;
                $this->entries[] = $s + ['index' => $i, 'link' => $link];
            }
        } elseif ($this->engine === 'PharData') {
            $this->archive = new \PharData($path);
            if (!$this->archive->isFileFormat(\Phar::ZIP) || count($this->archive) > 4000) { throw new \RuntimeException('Invalid or oversized ZIP archive.'); }
            $prefix = 'phar://' . str_replace('\\', '/', realpath($path)) . '/';
            foreach (new \RecursiveIteratorIterator($this->archive, \RecursiveIteratorIterator::LEAVES_ONLY) as $key => $file) {
                if (count($this->entries) >= 4000) { throw new \RuntimeException('The ZIP archive contains too many files.'); }
                $key = str_replace('\\', '/', $key);
                if (!str_starts_with($key, $prefix)) { throw new \RuntimeException('Invalid archive member path.'); }
                $name = substr($key, strlen($prefix));
                $this->entries[] = ['name' => $name, 'size' => $file->getSize(), 'comp_size' => $file->getCompressedSize(), 'index' => $name, 'link' => $file->isLink()];
            }
        } else {
            if (!class_exists('PclZip')) { require_once ABSPATH . 'wp-admin/includes/class-pclzip.php'; }
            $this->archive = new \PclZip($path);
            $list = $this->archive->listContent();
            if (!is_array($list) || count($list) > 4000) { throw new \RuntimeException('The ZIP directory is damaged or too large.'); }
            foreach ($list as $i => $s) {
                $this->entries[] = ['name' => $s['filename'], 'size' => (int)$s['size'], 'comp_size' => (int)$s['compressed_size'], 'index' => $i, 'crc' => $s['crc'] ?? null, 'link' => false];
            }
        }
    }

    public function entries(): array { return $this->entries; }
    public function reader(): string { return $this->engine; }

    public function read(array $entry, int $limit = 16777216): string {
        $size = (int)($entry['size'] ?? 0);
        if ($size < 1 || $size > $limit || !empty($entry['link'])) { throw new \RuntimeException('Unsafe or oversized archive member.'); }
        if ($this->engine === 'ZipArchive') {
            $data = $this->archive->getFromIndex($entry['index'], $limit + 1);
        } elseif ($this->engine === 'PharData') {
            $info = $this->archive[$entry['name']];
            $stream = $info->openFile('rb');
            $data = ''; // Keep a hard bound even if a corrupt member lies about its size.
            while (!$stream->eof() && strlen($data) <= $size) {
                $part = $stream->fread(min(65536, $size + 1 - strlen($data)));
                if ($part === '') { break; }
                $data .= $part;
            }
            $stream = null;
            $entry['crc'] = $info->getCRC32();
        } else {
            $result = $this->archive->extract(PCLZIP_OPT_BY_INDEX, (int)$entry['index'], PCLZIP_OPT_EXTRACT_AS_STRING);
            $data = is_array($result) && count($result) === 1 && ($result[0]['status'] ?? '') === 'ok' ? ($result[0]['content'] ?? false) : false;
        }
        if (!is_string($data) || strlen($data) !== $size) { throw new \RuntimeException('An audio file in the ZIP is incomplete or corrupt.'); }
        if (isset($entry['crc']) && hash('crc32b', $data) !== sprintf('%08x', ((int)$entry['crc']) & 0xffffffff)) {
            throw new \RuntimeException('An audio file failed the ZIP checksum check.');
        }
        return $data;
    }

    public function close(): void {
        if ($this->archive instanceof \ZipArchive) { $this->archive->close(); }
        $this->archive = null;
    }
}
