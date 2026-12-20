"""Reject publication of HTML pages without a noindex directive in the head."""
from html.parser import HTMLParser
from pathlib import Path
import re


def html_files(root):
    root = Path(root)
    return sorted(p for p in root.rglob('*') if p.is_file()
                  and p.suffix.lower() in {'.html', '.htm'}
                  and '.git' not in p.relative_to(root).parts)


class IndexingParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head = False
        self.noindex = False

    def handle_starttag(self, tag, attrs):
        if tag == 'head':
            self.in_head = True
        elif tag == 'body':
            self.in_head = False
        elif tag == 'meta' and self.in_head:
            attrs = dict(attrs)
            if (attrs.get('name') or '').lower() == 'robots':
                directives = re.split(r'[\s,]+', (attrs.get('content') or '').lower())
                self.noindex |= 'noindex' in directives or 'none' in directives

    def handle_endtag(self, tag):
        if tag == 'head':
            self.in_head = False


def verify_noindex(root):
    pages = html_files(root)
    missing = []
    for page in pages:
        parser = IndexingParser()
        parser.feed(page.read_text('utf-8-sig'))
        if not parser.noindex:
            missing.append(page.relative_to(root).as_posix())
    if not pages or missing:
        raise RuntimeError('Search indexing protection missing: add '
                           '<meta name="robots" content="noindex"> inside <head>: '
                           + ', '.join(missing or ['no HTML pages found']))
    return [p.relative_to(root).as_posix() for p in pages]


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    args = ap.parse_args()
    pages = verify_noindex(args.root)
    print('HTML noindex check PASS: ' + str(len(pages)) + ' pages')
