import scrapy


class Spider(scrapy.Spider):
    name = "onepiece_tcg"
    allowed_domains = ["onepiece-cardgame.dev", "nakama.network"]
    start_urls = [
        "https://onepiece-cardgame.dev/",
        "https://nakama.network/",
    ]

    def parse(self, response):
        for article in response.css("article, .entry, .post, .card, .news-item")[:10]:
            title = article.css("h2::text, h3::text, h2 a::text, h3 a::text, .title::text").get("")
            link = article.css("a::attr(href)").get("")
            snippet = article.css("p::text, .excerpt::text, .description::text").get("")

            if not title.strip():
                continue

            if link and not link.startswith("http"):
                link = response.urljoin(link)

            images = []
            for img in article.css("img::attr(src)").getall()[:3]:
                images.append(response.urljoin(img) if not img.startswith("http") else img)

            title_lower = title.lower()
            is_leak = any(kw in title_lower for kw in ["leak", "reveal", "preview", "spoiler"])

            yield {
                "title": title.strip(),
                "url": link,
                "content": snippet.strip() if snippet else "",
                "source": f"site:{response.url.split('/')[2]}",
                "images": images,
                "isLeak": is_leak,
                "score": 10 if is_leak else 0,
            }
