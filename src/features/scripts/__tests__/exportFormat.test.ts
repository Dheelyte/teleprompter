import { copyTitle, formatExportAll, titleFromFileName } from '../exportFormat';

describe('export helpers', () => {
  it('formats all scripts into one text file', () => {
    const out = formatExportAll(
      [
        { title: 'One', body: 'Hello\n\n' },
        { title: 'Ọ̀kan', body: 'مرحبا' },
      ],
      'Exported',
    );
    expect(out).toBe('Exported\n\n===== One =====\n\nHello\n\n===== Ọ̀kan =====\n\nمرحبا\n');
  });

  it('derives titles from file names', () => {
    expect(titleFromFileName('speech.final.txt', 'Untitled')).toBe('speech.final');
    expect(titleFromFileName('.txt', 'Untitled')).toBe('Untitled');
    expect(titleFromFileName(null, 'Untitled')).toBe('Untitled');
  });

  it('numbers copies', () => {
    expect(copyTitle('A', [], 'copy')).toBe('A (copy)');
    expect(copyTitle('A', ['A (copy)'], 'copy')).toBe('A (copy 2)');
    expect(copyTitle('A', ['A (copy)', 'A (copy 2)'], 'copy')).toBe('A (copy 3)');
  });
});
