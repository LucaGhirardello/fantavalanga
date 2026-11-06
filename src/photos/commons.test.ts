import { describe, expect, it } from 'vitest';

import { creditsFromInfo, fileNameFromImage, fileNameFromInput, imagesByCompetitor, sparqlFor, squareCrop, stripHtml } from './commons';

describe('Wikidata images', () => {
  it('reads the Commons file name and keeps one image per athlete', () => {
    expect(fileNameFromImage('http://commons.wikimedia.org/wiki/Special:FilePath/Marco%20Odermatt%202019_(cropped).jpg')).toBe(
      'Marco Odermatt 2019 (cropped).jpg',
    );
    const map = imagesByCompetitor([
      { fis: { value: '190231' }, image: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/B.jpg' } },
      { fis: { value: '190231' }, image: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/A.jpg' } },
      { fis: { value: '106332' }, image: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Hirscher-001.jpg' } },
    ]);
    expect(Object.fromEntries(map)).toEqual({ '190231': 'A.jpg', '106332': 'Hirscher-001.jpg' });
  });
  it('builds the query with clean IDs only', () => {
    expect(sparqlFor(['190231', '10"6332'])).toContain('VALUES ?fis { "190231" "106332" }');
  });
});

describe('Commons credits', () => {
  const page = {
    title: 'File:Hirscher-001.jpg',
    imageinfo: [
      {
        thumburl: 'https://thumb.wikimedia.org/x/330px-Hirscher-001.jpg',
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:Hirscher-001.jpg',
        mime: 'image/jpeg',
        extmetadata: {
          Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:X">Andreas Tröster</a>' },
          LicenseShortName: { value: 'CC BY-SA 3.0 de' },
          LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en' },
        },
      },
    ],
  };
  it('takes author, license and links, without HTML', () => {
    expect(creditsFromInfo(page)).toEqual({
      file: 'Hirscher-001.jpg',
      thumbUrl: 'https://thumb.wikimedia.org/x/330px-Hirscher-001.jpg',
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Hirscher-001.jpg',
      author: 'Andreas Tröster',
      license: 'CC BY-SA 3.0 de',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en',
    });
  });
  it('skips files without a license or that are not photos', () => {
    const noLicense = { ...page, imageinfo: [{ ...page.imageinfo[0], extmetadata: {} }] };
    expect(creditsFromInfo(noLicense)).toBeNull();
    const svg = { ...page, imageinfo: [{ ...page.imageinfo[0], mime: 'image/svg+xml' }] };
    expect(creditsFromInfo(svg)).toBeNull();
  });
  it('cleans HTML entities', () => {
    expect(stripHtml('<span>Foto&nbsp;di <b>Anna &amp; Bea</b></span>')).toBe('Foto di Anna & Bea');
  });
});

describe('square crop', () => {
  it('keeps the full width of a portrait, a bit above the middle', () => {
    expect(squareCrop(330, 380)).toEqual({ left: 0, top: 10, size: 330 });
  });
  it('centers a landscape photo', () => {
    expect(squareCrop(500, 300)).toEqual({ left: 100, top: 0, size: 300 });
  });
});

describe('admin input', () => {
  it('accepts a file page URL, "File:…" or the bare name', () => {
    expect(fileNameFromInput('https://commons.wikimedia.org/wiki/File:Marco_Odermatt_2023.jpg')).toBe('Marco Odermatt 2023.jpg');
    expect(fileNameFromInput('File:Hirscher-001.jpg')).toBe('Hirscher-001.jpg');
    expect(fileNameFromInput('Hirscher-001.JPG')).toBe('Hirscher-001.JPG');
    expect(fileNameFromInput('https://www.fis-ski.com/foto.jpg')).toBeNull();
    expect(fileNameFromInput('ciao')).toBeNull();
  });
});
