import { Plugin } from '@/types/plugin';
import { FilterTypes, Filters } from '@libs/filterInput';
import { fetchApi } from '@libs/fetch';
import { load as parseHTML } from 'cheerio';

class LycanToonsPlugin implements Plugin.PluginBase {
  id = 'lycantoons';
  name = 'Lycan Toons';
  site = 'https://lycantoons.com';
  version = '1.0.0';
  icon = 'src/pt/lycantoons/icon.png';

  filters?: Filters | undefined = {
    sort: {
      type: FilterTypes.Picker,
      label: 'Ordenar por',
      value: 'latest',
      options: [
        { label: 'Recentes', value: 'latest' },
        { label: 'Populares', value: 'popular' },
      ],
    },
  };

  private buildNovelsCatalogUrl(pageNo: number, sort?: string): string {
    const order = sort ? `&sort=${encodeURIComponent(sort)}` : '';
    return `${this.site}/novels?type=novel${order}&page=${pageNo}`;
  }

  async popularNovels(
    pageNo: number,
    {
      filters,
      showLatestNovels,
    }: Plugin.PopularNovelsOptions<typeof this.filters>,
  ): Promise<Plugin.NovelItem[]> {
    const sort = showLatestNovels ? 'latest' : filters?.sort?.value || 'latest';
    const url = this.buildNovelsCatalogUrl(pageNo, sort);
    const body = await fetchApi(url).then(res => res.text());
    const $ = parseHTML(body);
    const novels: Plugin.NovelItem[] = [];

    $('.novel-card, .manga-item, .post-item, article').each((_, el) => {
      const card = $(el);
      const badgeOrType = card
        .find('.type, .format, .badge, .category')
        .text()
        .toLowerCase();
      if (badgeOrType.includes('manhwa') || badgeOrType.includes('manhua'))
        return;

      const anchor = card.find('a').first();
      const name = (
        anchor.attr('title') ||
        anchor.text() ||
        card.find('h2, h3, .title').text()
      ).trim();
      const path = anchor.attr('href')?.trim();
      const cover =
        card.find('img').attr('data-src') || card.find('img').attr('src') || '';

      if (name && path) {
        novels.push({
          name,
          path: path.startsWith('http') ? path.replace(this.site, '') : path,
          cover: cover.startsWith('http')
            ? cover
            : cover
              ? `${this.site}${cover}`
              : undefined,
        });
      }
    });

    return novels;
  }

  async parseNovel(novelPath: string): Promise<Plugin.SourceNovel> {
    const url = novelPath.startsWith('http')
      ? novelPath
      : `${this.site}${novelPath}`;
    const body = await fetchApi(url).then(res => res.text());
    const $ = parseHTML(body);

    const novel: Plugin.SourceNovel = {
      path: novelPath,
      name:
        $('h1, .novel-title, .entry-title').first().text().trim() ||
        'Sem título',
      cover:
        $('.novel-cover img, .cover img, article img')
          .first()
          .attr('data-src') ||
        $('.novel-cover img, .cover img, article img').first().attr('src'),
      summary: $('.summary, .sinopse, .description, .entry-content p')
        .first()
        .text()
        .trim(),
      author: $('.author, .autor').first().text().trim() || undefined,
      status: $('.status').first().text().trim() || undefined,
      chapters: [],
    };

    const chapters: Plugin.ChapterItem[] = [];
    $(
      '.chapter-list a, .chapters a, .wp-manga-chapter a, ul.list-chapter a',
    ).each((_, el) => {
      const link = $(el);
      const name = link.text().trim();
      const href = link.attr('href')?.trim();
      if (name && href) {
        chapters.push({
          name,
          path: href.startsWith('http') ? href.replace(this.site, '') : href,
          chapterNumber: chapters.length + 1,
        });
      }
    });

    novel.chapters = chapters;
    return novel;
  }

  async parseChapter(chapterPath: string): Promise<string> {
    const url = chapterPath.startsWith('http')
      ? chapterPath
      : `${this.site}${chapterPath}`;
    const body = await fetchApi(url).then(res => res.text());
    const $ = parseHTML(body);
    const content = $(
      '.chapter-content, .reading-content, .entry-content, article',
    ).first();
    content.find('script, style, .ads, .advertisement').remove();
    return content.html()?.trim() || '';
  }

  async searchNovels(
    searchTerm: string,
    pageNo: number,
  ): Promise<Plugin.NovelItem[]> {
    const url = `${this.site}/?s=${encodeURIComponent(searchTerm)}&type=novel&paged=${pageNo}`;
    const body = await fetchApi(url).then(res => res.text());
    const $ = parseHTML(body);
    const results: Plugin.NovelItem[] = [];

    $('.novel-card, .search-item, article').each((_, el) => {
      const card = $(el);
      const badgeOrType = card
        .find('.type, .format, .badge, .category')
        .text()
        .toLowerCase();
      if (badgeOrType.includes('manhwa') || badgeOrType.includes('manhua'))
        return;

      const anchor = card.find('a').first();
      const name = (
        anchor.attr('title') ||
        anchor.text() ||
        card.find('h2, h3, .title').text()
      ).trim();
      const path = anchor.attr('href')?.trim();
      const cover =
        card.find('img').attr('data-src') || card.find('img').attr('src') || '';

      if (name && path) {
        results.push({
          name,
          path: path.startsWith('http') ? path.replace(this.site, '') : path,
          cover: cover.startsWith('http')
            ? cover
            : cover
              ? `${this.site}${cover}`
              : undefined,
        });
      }
    });

    return results;
  }
}

export default new LycanToonsPlugin();
