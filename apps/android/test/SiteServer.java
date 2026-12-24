package app.homesweethome;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/** Serves the assets of the app the way HouseView does, so that a browser here can try the page. */
public final class SiteServer {
    public static void main(String[] args) throws IOException {
        Path assets = Path.of(args[0]);
        var headers = Site.headers(Files.readString(assets.resolve("web/_headers")));
        HttpServer server =
                HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> answer(exchange, assets, headers));
        server.start();
        System.out.println(server.getAddress().getPort());
    }

    private static void answer(HttpExchange exchange, Path assets, java.util.Map<String, String> headers)
            throws IOException {
        Site.Page page = Site.find(exchange.getRequestMethod(), Site.ORIGIN + exchange.getRequestURI());
        try (exchange) {
            if (page == null || !Files.exists(assets.resolve(page.asset))) {
                exchange.sendResponseHeaders(404, -1);
                return;
            }
            byte[] file = Files.readAllBytes(assets.resolve(page.asset));
            if (page.asset.equals("web/index.html")) {
                file = Site.withScript(new String(file, StandardCharsets.UTF_8))
                        .getBytes(StandardCharsets.UTF_8);
            }
            headers.forEach(exchange.getResponseHeaders()::set);
            exchange.getResponseHeaders().set("Content-Type", page.type + (page.isText() ? "; charset=utf-8" : ""));
            exchange.sendResponseHeaders(200, file.length);
            exchange.getResponseBody().write(file);
        }
    }
}
