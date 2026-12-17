// Minimal GitHub Action entry point
const core = require('@actions/core');

try {
  // Parse inputs (these will be provided by GitHub)
  const testGlob = core.getInput('test-glob');
  const runnerCount = parseInt(core.getInput('runner-count')) || 4;

  core.info(`Smart Test Splitter started with: ${testGlob}, ${runnerCount} runners`);

  // Output matrix for GitHub Actions
  core.setOutput('matrix', JSON.stringify({
    strategy: {
      matrix: [
        { tests: [] }  // Will be populated by actual logic
      ]
    }
  }));

  core.setOutput('total-estimated-duration-ms', 0);

} catch (error) {
  core.setFailed(error.message);
} catch (error) {
  core.setFailed(`Unexpected error: ${error.message}`);
}