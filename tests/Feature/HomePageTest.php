<?php

namespace Tests\Feature;

use Tests\TestCase;

class HomePageTest extends TestCase
{
    public function test_renders_and_asks_crawlers_not_to_index_it(): void
    {
        $this->get(route('home'))->assertOk()->assertSeeHtml('<meta name="robots" content="noindex, nofollow, noarchive">');
    }

    public function test_ignores_unknown_appearance_cookie_values(): void
    {
        $this->withUnencryptedCookie('appearance', "dark';alert(1);'")
            ->get(route('home'))->assertOk()->assertSeeHtml("const appearance = 'system';")->assertDontSeeHtml('alert(1)');
    }
}
