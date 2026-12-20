<script>
  import { screen, summary } from '../lib/ui.js';
</script>

<main id="menu" hidden={$screen !== 'menu'} class="view menu">
<div class="mark">◉</div>
<h1>Make a memory.</h1>
<p id="menuSummary">{$summary.count} photos · {$summary.first}s first countdown · {$summary.between}s between photos</p>
<button id="start" class="primary start">Start photo booth →</button>
<div class="row" style="margin-top:16px">
<button id="openConfig">⚙ Configuration</button>
<button id="openGallery">▧ Gallery</button>
</div>
<p id="menuStatus" class="notice" role="status"></p>
</main>
