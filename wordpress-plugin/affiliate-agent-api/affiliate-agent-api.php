<?php
/**
 * Plugin Name: Affiliate Agent API
 * Description: Affiliate Agent Factory API'sinden makaleleri çekip WordPress'te gösterir.
 * Version: 1.0.0
 * Author: Affiliate Agent Factory
 * Text Domain: affiliate-agent-api
 */

if (!defined('ABSPATH')) {
    exit;
}

define('AFFILIATE_AGENT_API_VERSION', '1.0.0');

class Affiliate_Agent_API {
    private string $option_name = 'affiliate_agent_api_settings';

    public function __construct() {
        add_action('admin_menu', [$this, 'add_settings_page']);
        add_action('admin_init', [$this, 'register_settings']);
        add_shortcode('affiliate_articles', [$this, 'shortcode_articles']);
        add_shortcode('affiliate_article', [$this, 'shortcode_article']);
        add_shortcode('affiliate_blog', [$this, 'shortcode_blog']);

        // Local HTTP ortamında Uygulama Şifreleri'ni etkinleştir (WordPress'e aktar için)
        add_filter('wp_is_application_passwords_available', '__return_true');
    }

    public function get_settings(): array {
        $defaults = [
            'api_base_url' => 'http://127.0.0.1:3002',
            'api_key' => '',
            'published_only' => true,
            'cache_ttl' => 3600,
        ];
        $saved = get_option($this->option_name, []);
        return wp_parse_args($saved, $defaults);
    }

    public function add_settings_page(): void {
        add_options_page(
            'Affiliate Agent API',
            'Affiliate Agent API',
            'manage_options',
            'affiliate-agent-api',
            [$this, 'render_settings_page']
        );
    }

    public function register_settings(): void {
        register_setting('affiliate_agent_api', $this->option_name, [
            'sanitize_callback' => [$this, 'sanitize_settings'],
        ]);
    }

    public function sanitize_settings(array $input): array {
        return [
            'api_base_url' => esc_url_raw(untrailingslashit($input['api_base_url'] ?? '')),
            'api_key' => sanitize_text_field($input['api_key'] ?? ''),
            'published_only' => !empty($input['published_only']),
            'cache_ttl' => absint($input['cache_ttl'] ?? 3600),
        ];
    }

    public function render_settings_page(): void {
        $s = $this->get_settings();
        ?>
        <div class="wrap">
            <h1>Affiliate Agent API Ayarları</h1>
            <form method="post" action="options.php">
                <?php settings_fields('affiliate_agent_api'); ?>
                <table class="form-table">
                    <tr>
                        <th><label for="api_base_url">API Base URL</label></th>
                        <td>
                            <input type="url" id="api_base_url" name="<?php echo esc_attr($this->option_name); ?>[api_base_url]"
                                   value="<?php echo esc_attr($s['api_base_url']); ?>" class="regular-text" placeholder="http://127.0.0.1:3002">
                            <p class="description">Sondaki / olmamalı. Local: http://127.0.0.1:3002 veya ngrok URL</p>
                        </td>
                    </tr>
                    <tr>
                        <th><label for="api_key">API Key</label></th>
                        <td>
                            <input type="password" id="api_key" name="<?php echo esc_attr($this->option_name); ?>[api_key]"
                                   value="<?php echo esc_attr($s['api_key']); ?>" class="regular-text">
                            <p class="description">Opsiyonel. .env'de API_PUBLIC_KEY tanımlıysa girin.</p>
                        </td>
                    </tr>
                    <tr>
                        <th><label for="published_only">Sadece yayında</label></th>
                        <td>
                            <input type="checkbox" id="published_only" name="<?php echo esc_attr($this->option_name); ?>[published_only]"
                                   <?php checked($s['published_only']); ?>>
                            <label for="published_only">Sadece publish_ready: true makaleleri göster</label>
                        </td>
                    </tr>
                    <tr>
                        <th><label for="cache_ttl">Cache süresi (saniye)</label></th>
                        <td>
                            <input type="number" id="cache_ttl" name="<?php echo esc_attr($this->option_name); ?>[cache_ttl]"
                                   value="<?php echo esc_attr($s['cache_ttl']); ?>" min="0" step="60">
                            <p class="description">0 = cache kapalı</p>
                        </td>
                    </tr>
                </table>
                <?php submit_button(); ?>
            </form>
            <hr>
            <h2>Kullanım</h2>
            <p><strong>Önerilen (liste + detay):</strong> <code>[affiliate_blog]</code></p>
            <p><strong>Alternatif:</strong> <code>[affiliate_articles]</code> – aynı işlev</p>
            <p><strong>Tek makale:</strong> <code>[affiliate_article slug="makale-slug"]</code></p>
            <p>Slug değerlerini outputs/ klasöründeki JSON dosya adlarından alın (uzantısız).</p>
            <hr>
            <h3>Local WordPress – Uygulama Şifresi</h3>
            <p class="description">Bu eklenti local HTTP ortamında Uygulama Şifreleri&apos;ni otomatik etkinleştirir. Yine de görünmüyorsa <code>wp-config.php</code> dosyasına ekleyin:</p>
            <pre style="background:#f5f5f5;padding:0.5rem;border-radius:4px;font-size:12px;">define( 'WP_ENVIRONMENT_TYPE', 'local' );</pre>
        </div>
        <?php
    }

    private function fetch(string $url): array {
        $s = $this->get_settings();
        $headers = ['Accept' => 'application/json'];
        if (!empty($s['api_key'])) {
            $headers['X-API-Key'] = $s['api_key'];
        }

        $response = wp_remote_get($url, [
            'timeout' => 15,
            'headers' => $headers,
        ]);

        if (is_wp_error($response)) {
            return ['error' => $response->get_error_message()];
        }

        $code = wp_remote_retrieve_response_code($response);
        if ($code !== 200) {
            return ['error' => 'API error: ' . $code];
        }

        $body = wp_remote_retrieve_body($response);
        $data = json_decode($body, true);
        return is_array($data) ? $data : ['error' => 'Invalid JSON'];
    }

    private function get_articles(): array {
        $s = $this->get_settings();
        $cache_key = 'affiliate_articles_' . ($s['published_only'] ? 'pub' : 'all');
        $cache_ttl = (int) $s['cache_ttl'];

        if ($cache_ttl > 0) {
            $cached = get_transient($cache_key);
            if ($cached !== false) {
                return $cached;
            }
        }

        $url = $s['api_base_url'] . '/api/public/articles';
        if ($s['published_only']) {
            $url .= '?published=1';
        }

        $data = $this->fetch($url);
        $articles = $data['articles'] ?? [];

        if (isset($data['error'])) {
            return ['_error' => $data['error'], 'articles' => []];
        }

        if ($cache_ttl > 0) {
            set_transient($cache_key, $articles, $cache_ttl);
        }

        return $articles;
    }

    private function get_article(string $slug): ?array {
        $s = $this->get_settings();
        $cache_key = 'affiliate_article_' . sanitize_key($slug);
        $cache_ttl = (int) $s['cache_ttl'];

        if ($cache_ttl > 0) {
            $cached = get_transient($cache_key);
            if ($cached !== false) {
                return $cached;
            }
        }

        $url = $s['api_base_url'] . '/api/public/articles/' . rawurlencode($slug);
        $data = $this->fetch($url);

        if (isset($data['error'])) {
            return null;
        }

        if ($cache_ttl > 0) {
            set_transient($cache_key, $data, $cache_ttl);
        }

        return $data;
    }

    public function shortcode_articles(): string {
        $slug = isset($_GET['affiliate_slug']) ? sanitize_text_field(wp_unslash($_GET['affiliate_slug'])) : '';
        if ($slug) {
            return $this->shortcode_article(['slug' => $slug]);
        }

        $articles = $this->get_articles();

        if (isset($articles['_error'])) {
            return '<p class="affiliate-agent-error">' . esc_html($articles['_error']) . '</p>';
        }

        if (empty($articles)) {
            return '<p>Henüz makale yok.</p>';
        }

        $html = '<div class="affiliate-agent-list">';
        foreach ($articles as $a) {
            $slug = esc_attr($a['slug'] ?? '');
            $title = esc_html($a['title'] ?? '');
            $excerpt = esc_html($a['excerpt'] ?? '');
            $url = get_permalink();
            $url = add_query_arg('affiliate_slug', $slug, $url);
            $html .= '<article class="affiliate-agent-item">';
            $html .= '<h2><a href="' . esc_url($url) . '">' . $title . '</a></h2>';
            if ($excerpt) {
                $html .= '<p>' . $excerpt . '</p>';
            }
            $html .= '</article>';
        }
        $html .= '</div>';

        return $html;
    }

    public function shortcode_article(array $atts): string {
        $atts = shortcode_atts(['slug' => ''], $atts, 'affiliate_article');
        $slug = trim($atts['slug']);

        if (!$slug) {
            $slug = isset($_GET['affiliate_slug']) ? sanitize_text_field($_GET['affiliate_slug']) : '';
        }

        if (!$slug) {
            return '<p>Slug belirtilmedi.</p>';
        }

        $article = $this->get_article($slug);

        if (!$article) {
            return '<p>Makale bulunamadı.</p>';
        }

        $title = esc_html($article['title'] ?? '');
        $content = $article['content'] ?? '';
        $featured = $article['featured_image'] ?? '';
        $schema = $article['schema'] ?? null;

        $html = '<article class="affiliate-agent-article">';
        $html .= '<header><h1>' . $title . '</h1></header>';
        if ($featured) {
            $html .= '<p><img src="' . esc_url($featured) . '" alt="' . esc_attr($title) . '" style="max-width:100%;height:auto;"></p>';
        }
        $html .= '<div class="affiliate-agent-content prose">' . wp_kses_post($content) . '</div>';
        if ($schema && is_array($schema)) {
            $html .= '<script type="application/ld+json">' . wp_json_encode($schema, JSON_UNESCAPED_UNICODE) . '</script>';
        }
        $html .= '</article>';

        return $html;
    }

    /**
     * Tek shortcode: liste veya tek makale (URL'de affiliate_slug varsa).
     * Önerilen: Blog sayfasına [affiliate_blog] ekleyin.
     */
    public function shortcode_blog(): string {
        $slug = isset($_GET['affiliate_slug']) ? sanitize_text_field(wp_unslash($_GET['affiliate_slug'])) : '';
        if ($slug) {
            return $this->shortcode_article(['slug' => $slug]);
        }
        return $this->shortcode_articles();
    }
}

new Affiliate_Agent_API();
