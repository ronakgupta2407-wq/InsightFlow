import React from 'react';

interface MarkdownTextProps {
  text: string;
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[Source:\s*[^\]]+\])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`${keyPrefix}-b-${idx}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={`${keyPrefix}-c-${idx}`} className="inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[Source:')) {
      parts.push(
        <span key={`${keyPrefix}-s-${idx}`} className="cite-chip">
          {token.slice(1, -1)}
        </span>
      );
    }
    lastIndex = match.index + token.length;
    idx += 1;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

export const MarkdownText: React.FC<MarkdownTextProps> = ({ text }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (key: string) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={key} className="md-list">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`ul-${index}`);
      return;
    }

    if (/^[-*•]\s+/.test(line)) {
      listItems.push(line.replace(/^[-*•]\s+/, ''));
      return;
    }

    flushList(`ul-${index}`);

    if (/^#{1,3}\s+/.test(line)) {
      const heading = line.replace(/^#{1,3}\s+/, '');
      blocks.push(
        <h4 key={`h-${index}`} className="md-heading">
          {renderInline(heading, `h-${index}`)}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${index}`} className="md-paragraph">
        {renderInline(line, `p-${index}`)}
      </p>
    );
  });

  flushList('ul-end');

  return <div className="md-body">{blocks}</div>;
};
