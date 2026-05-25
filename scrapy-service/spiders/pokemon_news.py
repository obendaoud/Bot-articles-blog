import scrapy


class Spider(scrapy.Spider):
    name = "pokemon_news"
    allowed_domains = ["pokemon.com"]
    start_urls = ["https://www.pokemon.com/fr/nouvelles-pokemon"]

    def parse(self, response):
        for article in response.css(".news-list li, .media-pokemon a, article")[:10]:
            title = article.css("h3::text, h2::text, .title::text").get("")
            link = article.css("a::attr(href)").get("")
            image = article.css("img::attr(src)").get("")

            if not title.strip():
                continue

            if link and not link.startswith("http"):
                link = response.urljoin(link)
            if image and not image.startswith("http"):
                image = response.urljoin(image)

            yield {
                "title": title.strip(),
                "url": link,
                "content": article.css("p::text").get(""),
                "source": "site:Pokemon.com",
                "images": [image] if image else [],
                "isLeak": False,
                "score": 0,
            }
