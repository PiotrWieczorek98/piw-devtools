<?php

namespace Tests\Feature;

use Tests\TestCase;

class ToolControllerTest extends TestCase
{
    public function test_converts_php_serialized_data_to_json_preserving_key_order(): void
    {
        $input = serialize(['b' => 1, 5 => 'x', 2 => [1.0, true, null], 'pl' => 'zażółć']);

        $this->postJson(route('tools.php-to-json'), ['input' => $input])
            ->assertOk()
            ->assertExactJson(['json' => '{"b":1,"5":"x","2":[1.0,true,null],"pl":"zażółć"}']);
    }

    public function test_converts_objects_without_instantiating_them(): void
    {
        $input = 'O:9:"App\Thing":2:{s:17:"'."\0App\Thing\0".'secret";s:1:"a";s:7:"'."\0*\0".'prot";i:1;}';

        $this->postJson(route('tools.php-to-json'), ['input' => $input])
            ->assertOk()
            ->assertExactJson(['json' => '{"__class":"App\\\\Thing","secret":"a","prot":1}']);
    }

    public function test_rejects_serialized_references_that_expand_exponentially(): void
    {
        // Each level holds the level below twice, the second time by reference: 2^40 leaves from ~700 bytes.
        $levels = 40;
        $input = 's:1:"x";';

        for ($level = $levels; $level >= 1; $level--) {
            $input = 'a:2:{i:0;'.$input.'i:1;R:'.($level + 1).';}';
        }

        $this->postJson(route('tools.php-to-json'), ['input' => $input])
            ->assertJsonValidationErrors(['input' => 'larger than 10 MB']);
    }

    public function test_reports_invalid_serialized_input(): void
    {
        $this->postJson(route('tools.php-to-json'), ['input' => 'a:1:{s:3:"ab";i:1;}'])->assertJsonValidationErrors(['input']);
        $this->postJson(route('tools.php-to-json'), ['input' => 'not serialized'])->assertJsonValidationErrors(['input']);
    }

    public function test_accepts_serialized_false(): void
    {
        $this->postJson(route('tools.php-to-json'), ['input' => 'b:0;'])->assertOk()->assertExactJson(['json' => 'false']);
    }

    public function test_converts_json_to_php_serialized_data(): void
    {
        $this->postJson(route('tools.json-to-php'), ['input' => '{"b":1,"5":"x","2":[1.0,true,null],"pl":"zażółć"}'])
            ->assertOk()
            ->assertExactJson(['php' => serialize(['b' => 1, 5 => 'x', 2 => [1.0, true, null], 'pl' => 'zażółć'])]);
    }

    public function test_json_with_class_marker_round_trips_to_a_serialized_object(): void
    {
        $php = $this->postJson(route('tools.json-to-php'), ['input' => '{"__class":"App\\\\Thing","secret":"a","items":[{"__class":"App\\\\Item","id":1}]}'])
            ->assertOk()
            ->json('php');

        $this->assertSame('O:9:"App\Thing":2:{s:6:"secret";s:1:"a";s:5:"items";a:1:{i:0;O:8:"App\Item":1:{s:2:"id";i:1;}}}', $php);

        $this->postJson(route('tools.php-to-json'), ['input' => $php])
            ->assertExactJson(['json' => '{"__class":"App\\\\Thing","secret":"a","items":[{"__class":"App\\\\Item","id":1}]}']);
    }

    public function test_reports_invalid_json_input(): void
    {
        $this->postJson(route('tools.json-to-php'), ['input' => '{"a":'])->assertJsonValidationErrors(['input']);
    }

    public function test_rejects_oversized_converter_input(): void
    {
        $input = str_repeat('a', 1_000_001);

        $this->postJson(route('tools.php-to-json'), ['input' => $input])->assertJsonValidationErrors(['input']);
        $this->postJson(route('tools.json-to-php'), ['input' => $input])->assertJsonValidationErrors(['input']);
    }

    public function test_rate_limits_tool_requests(): void
    {
        for ($i = 0; $i < 120; $i++) {
            $this->postJson(route('tools.php-to-json'), ['input' => 'b:0;'])->assertOk();
        }

        $this->postJson(route('tools.php-to-json'), ['input' => 'b:0;'])->assertTooManyRequests();
    }
}
