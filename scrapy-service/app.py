from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from scrapy.crawler import CrawlerRunner
from scrapy.utils.project import get_project_settings
from twisted.internet import reactor, defer
from threading import Thread
import importlib
import asyncio

app = FastAPI(title="Scrapy Service", version="1.0.0")

_reactor_thread = None


def _ensure_reactor():
    global _reactor_thread
    if _reactor_thread is None:
        _reactor_thread = Thread(target=reactor.run, args=(False,), daemon=True)
        _reactor_thread.start()


class ScrapeRequest(BaseModel):
    spider: str
    args: dict = {}


class ScrapeResponse(BaseModel):
    items: list
    count: int


_collected_items: dict[str, list] = {}


@app.post("/scrape", response_model=ScrapeResponse)
async def scrape(request: ScrapeRequest):
    _ensure_reactor()

    spider_module = f"spiders.{request.spider}"
    try:
        mod = importlib.import_module(spider_module)
    except ModuleNotFoundError:
        raise HTTPException(status_code=404, detail=f"Spider '{request.spider}' not found")

    spider_cls = getattr(mod, "Spider", None)
    if spider_cls is None:
        raise HTTPException(status_code=404, detail=f"No Spider class in '{request.spider}'")

    job_id = f"{request.spider}_{id(request)}"
    _collected_items[job_id] = []

    class CollectorPipeline:
        def process_item(self, item, spider):
            _collected_items[job_id].append(dict(item))
            return item

    settings = get_project_settings()
    settings.set("ITEM_PIPELINES", {f"{__name__}.CollectorPipeline": 1})
    settings.set("LOG_LEVEL", "WARNING")
    settings.set("ROBOTSTXT_OBEY", True)
    settings.set("DOWNLOAD_DELAY", 2)
    settings.set("CONCURRENT_REQUESTS", 1)
    settings.set("USER_AGENT", "SEO-Bot/1.0 (+https://upcfrance.shop)")

    runner = CrawlerRunner(settings)

    loop = asyncio.get_event_loop()
    done = loop.create_future()

    def _run():
        d = runner.crawl(spider_cls, **request.args)
        d.addCallback(lambda _: loop.call_soon_threadsafe(done.set_result, True))
        d.addErrback(lambda f: loop.call_soon_threadsafe(done.set_exception, Exception(str(f))))

    reactor.callFromThread(_run)
    await done

    items = _collected_items.pop(job_id, [])
    return ScrapeResponse(items=items, count=len(items))


@app.get("/spiders")
async def list_spiders():
    import os
    spiders_dir = os.path.join(os.path.dirname(__file__), "spiders")
    return [
        f.replace(".py", "")
        for f in os.listdir(spiders_dir)
        if f.endswith(".py") and f != "__init__.py"
    ]


@app.get("/health")
async def health():
    return {"status": "ok"}
