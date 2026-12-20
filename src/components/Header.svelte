<script>
  import { screen, summary } from '../lib/ui.js';
</script>

<header id="header" hidden={$screen === 'capture'}>
<div>
<div class="brand">Frame<span>Lab.</span>
</div>
<div class="tag">Photo booth experience</div>
</div>
<span id="headerSummary" class="pill">{$summary.count} photos</span>
</header>
