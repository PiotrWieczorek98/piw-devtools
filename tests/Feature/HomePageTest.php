<?php

namespace Tests\Feature;

use Tests\TestCase;

class HomePageTest extends TestCase
{
    public function test_renders_and_asks_crawlers_not_to_index_it(): void
    {
        $this->get(route('home'))->assertOk()->assertSeeHtml('<meta name="robots" content="noindex, nofollow, noarchive">');
    }
}
