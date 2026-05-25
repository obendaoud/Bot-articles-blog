import scrapy


class Spider(scrapy.Spider):
    name = "pokebeach"
    allowed_domains = ["pokebeach.com"]
    start_urls = ["https://www.pokebeach.com/"]

    def parse(self, response):
        for article in response.css("article, .entry, .post")[:10]:
            title = article.css("h2 a::text, h3 a::text, .entry-title a::text").get("")
            link = article.css("h2 a::attr(href), h3 a::attr(href), .entry-title a::attr(href)").get("")
            image = article.css("img::attr(src)").get("")
            snippet = article.css("p::text, .entry-summary::text, .excerpt::text").get("")

            if not title.strip():
                continue

            if link and not link.startswith("http"):
                link = response.urljoin(link)

            images = []
            for img in article.css("img::attr(src)").getall():
                img_url = response.urljoin(img) if not img.startswith("http") else img
                images.append(img_url)

            title_lower = title.lower()
            is_leak = any(kw in title_lower for kw in ["leak", "reveal", "rumor", "spoiler"])

            yield {
                "title": title.strip(),
                "url": link,
                "content": snippet.strip() if snippet else "",
                "source": "site:PokeBeach",
                "images": images[:3],
                "isLeak": is_leak,
                "score": 10 if is_leak else 0,
            }
