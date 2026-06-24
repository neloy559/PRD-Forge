'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { chatApi } from '@/lib/api'
import { toast } from 'sonner'
import ReactMarkdown from 'react-markdown'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Send, Bot, Sparkles, Copy, Check } from 'lucide-react'

const SUGGESTED_PROMPTS = [
  "I'm building a mobile app for tracking daily habits and wellness routines",
  "We need a SaaS platform that helps small teams manage projects and invoices",
  "Help me write a PRD for an AI-powered customer support chatbot",
  "Our team wants to build an internal knowledge base with search and tagging",
]

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
      className="opacity-0 group-hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 max-sm:opacity-100 transition-opacity p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
      aria-label="Copy message"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
      )}
    </button>
  )
}

function CodeBlock({ language, children }: { language: string; children: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(children)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="relative my-3 rounded-lg overflow-hidden border border-border">
      <div className="flex items-center justify-between px-4 py-2 bg-neutral-800 text-neutral-200 text-xs">
        <span className="font-mono">{language || 'code'}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 hover:text-white transition-colors"
          aria-label="Copy code"
        >
          {copied ? (
            <><Check className="h-3.5 w-3.5 text-green-400" /><span>Copied</span></>
          ) : (
            <><Copy className="h-3.5 w-3.5" /><span>Copy</span></>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || 'text'}
        style={oneDark}
        customStyle={{ margin: 0, borderRadius: 0, fontSize: '13px' }}
      >
        {children.trim()}
      </SyntaxHighlighter>
    </div>
  )
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <ReactMarkdown
      components={{
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || '')
          const codeStr = String(children).replace(/\n$/, '')
          const isInline = !match && !codeStr.includes('\n')
          if (isInline) {
            return (
              <code
                className="bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded text-[13px] font-mono"
                {...props}
              >
                {children}
              </code>
            )
          }
          return <CodeBlock language={match?.[1] || ''}>{codeStr}</CodeBlock>
        },
        p({ children }) {
          return <p className="mb-2 last:mb-0">{children}</p>
        },
        ul({ children }) {
          return <ul className="list-disc list-outside ml-4 mb-2 space-y-1">{children}</ul>
        },
        ol({ children }) {
          return <ol className="list-decimal list-outside ml-4 mb-2 space-y-1">{children}</ol>
        },
        h1({ children }) {
          return <h1 className="text-lg font-bold mb-2 mt-3">{children}</h1>
        },
        h2({ children }) {
          return <h2 className="text-base font-bold mb-1.5 mt-2.5">{children}</h2>
        },
        h3({ children }) {
          return <h3 className="text-sm font-bold mb-1 mt-2">{children}</h3>
        },
        blockquote({ children }) {
          return (
            <blockquote className="border-l-3 border-amber-500 pl-3 italic text-muted-foreground my-2">
              {children}
            </blockquote>
          )
        },
      }}
    >
      {content}
    </ReactMarkdown>
  )
}

interface ChatTabProps {
  projectId: string
}

export function ChatTab({ projectId }: ChatTabProps) {
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isSendingRef = useRef(false)

  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['messages', projectId],
    queryFn: () => chatApi.getMessages(projectId),
  })

  const generatePrd = useMutation({
    mutationFn: () => chatApi.generatePrd(projectId),
    onMutate: () => setIsGenerating(true),
    onSuccess: () => {
      setIsGenerating(false)
      queryClient.invalidateQueries({ queryKey: ['messages', projectId] })
      queryClient.invalidateQueries({ queryKey: ['prd-versions', projectId] })
      toast.success('PRD generated successfully!')
    },
    onError: (err: any) => {
      setIsGenerating(false)
      toast.error(err.message || 'Failed to generate PRD')
    },
  })

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isSending, isGenerating, streamingText])

  const handleSend = useCallback((msgOverride?: string) => {
    const trimmed = (msgOverride ?? message).trim()
    if (!trimmed || isSendingRef.current) return
    isSendingRef.current = true
    setIsSending(true)
    setStreamingText('')
    setIsStreaming(true)

    setMessage('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    chatApi.sendStreaming(
      projectId,
      { message: trimmed },
      (token) => {
        setStreamingText((prev) => prev + token)
      },
      () => {
        setIsStreaming(false)
        setStreamingText('')
        queryClient.invalidateQueries({ queryKey: ['messages', projectId] })
        isSendingRef.current = false
        setIsSending(false)
      },
      (err) => {
        setIsStreaming(false)
        setStreamingText('')
        toast.error(err.message || 'Failed to send message')
        isSendingRef.current = false
        setIsSending(false)
        chatApi.send(projectId, { message: trimmed })
          .then(() => {
            queryClient.invalidateQueries({ queryKey: ['messages', projectId] })
          })
          .catch(() => {
            toast.error('Failed to send message')
          })
      }
    )
  }, [message, projectId, queryClient])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleSuggestionClick = (prompt: string) => {
    setMessage('')
    handleSend(prompt)
  }

  const canGeneratePrd = messages.filter((m) => m.role === 'user').length >= 2

  return (
    <Card className="overflow-hidden">
      <div ref={scrollRef} className="h-[500px] overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
        {messagesLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className={`flex gap-3 ${i % 2 === 0 ? 'justify-end' : ''}`}>
                <Skeleton className="h-16 w-64 max-w-[80%] rounded-2xl" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 && !isSending ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Bot className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-2">Start a conversation</h3>
            <p className="text-muted-foreground text-sm max-w-md mb-6">
              Describe your product idea and the AI will ask targeted questions to understand your requirements.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg w-full px-4">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => handleSuggestionClick(prompt)}
                  className="group text-left p-3 rounded-xl border border-border bg-card hover:bg-amber-500/5 hover:border-amber-500/30 transition-all duration-200"
                >
                  <p className="text-sm text-foreground/80 group-hover:text-foreground leading-snug line-clamp-2">
                    {prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
            >
              {msg.role === 'assistant' && (
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center mt-1">
                  <Bot className="h-4 w-4 text-amber-600 dark:text-amber-500" />
                </div>
              )}
              <div className={`group max-w-[80%] ${msg.role === 'user' ? '' : ''}`}>
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-amber-600 text-white rounded-br-md'
                      : 'bg-muted rounded-bl-md'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  ) : (
                    <MarkdownContent content={msg.content} />
                  )}
                  <p className={`text-[10px] mt-1.5 ${msg.role === 'user' ? 'text-amber-100' : 'text-muted-foreground'}`}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                {msg.role === 'assistant' && (
                  <div className="flex justify-end mt-1">
                    <CopyButton text={msg.content} />
                  </div>
                )}
              </div>
            </motion.div>
          ))
        )}

        {isStreaming && streamingText && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center mt-1">
              <Bot className="h-4 w-4 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="max-w-[80%]">
              <div className="rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed bg-muted border border-border streaming-bubble">
                <MarkdownContent content={streamingText} />
              </div>
            </div>
          </div>
        )}

        {isSending && isStreaming && !streamingText && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center mt-1">
              <Bot className="h-4 w-4 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5 items-center h-4">
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-1" />
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-2" />
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-3" />
              </div>
            </div>
          </div>
        )}

        {isGenerating && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center mt-1">
              <Bot className="h-4 w-4 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5 items-center h-4">
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-1" />
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-2" />
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-3" />
              </div>
            </div>
          </div>
        )}
      </div>

      {canGeneratePrd && !isGenerating && !isSending && (
        <div className="px-4 sm:px-6 py-3 border-t border-border bg-amber-500/5">
          <div className="flex items-center justify-between max-w-6xl mx-auto">
            <p className="text-sm text-muted-foreground">
              You&apos;ve shared enough context. Ready to generate your PRD?
            </p>
            <Button
              size="sm"
              onClick={() => generatePrd.mutate()}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Generate PRD
            </Button>
          </div>
        </div>
      )}

      <div className="border-t border-border p-4">
        <div className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <Textarea
              ref={textareaRef}
              placeholder="Describe your product idea..."
              value={message}
              onChange={(e) => {
                setMessage(e.target.value)
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
              onKeyDown={handleKeyDown}
              rows={1}
              className="resize-none min-h-[44px] max-h-[120px] pr-12"
            />
          </div>
          <Button
            size="icon"
            className="h-11 w-11 flex-shrink-0 bg-amber-600 hover:bg-amber-700 text-white"
            onClick={() => handleSend()}
            disabled={!message.trim() || isSending}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  )
}