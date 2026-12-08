package com.studyspace.mq;

import com.studyspace.constants.NotifyConstants;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * RabbitMQ 拓扑配置：交换机、队列、绑定、消息转换器
 *
 * <p><b>这里只声明"项目自己的资源"，基础设施交给 Spring Boot 自动装配。</b>
 * 引入 {@code spring-boot-starter-amqp} 后，{@code RabbitAutoConfiguration} 已经按
 * {@code spring.rabbitmq.*} 建好了下面这些 bean：</p>
 * <ul>
 *   <li>{@code CachingConnectionFactory}（连接与 channel 复用，不用每次发消息重新握手）</li>
 *   <li>{@code RabbitTemplate}（发送端模板，会自动套用本类声明的 MessageConverter）</li>
 *   <li>{@code AmqpAdmin}（启动时把本类声明的交换机、队列、绑定真正创建到 broker 上，
 *       已存在且属性一致时是空操作，所以重复启动不会报错）</li>
 *   <li>{@code SimpleRabbitListenerContainerFactory}（bean 名就是 {@code rabbitListenerContainerFactory}，
 *       {@code @RabbitListener} 默认找它）</li>
 * </ul>
 *
 * <p>{@code @EnableRabbit} 同样不用手写：{@code RabbitAnnotationDrivenConfiguration} 在检测到
 * classpath 上有 {@code @RabbitListener} 时会自动开启注解驱动，注册
 * {@code RabbitListenerAnnotationBeanPostProcessor}。这一点如果哪天换到没有自动配置的环境，
 * 表现会非常隐蔽——消息明明进了队列（管理台里 ready=1），但 consumers 一直是 0，
 * 业务方法一次都不被调用。</p>
 *
 * <p><b>运行期策略不在这里写：</b>预取条数、消费失败重试、重试用尽后是否重回队列，
 * 全部集中在 {@code application.yaml} 的 {@code spring.rabbitmq.listener.simple} 下，
 * 尤其 {@code retry.max-attempts} 和 {@code default-requeue-rejected: false} 两项，
 * 决定了失败消息最终会进死信队列而不是把主队列堵死。</p>
 *
 * <p><b>拓扑结构：</b></p>
 * <pre>
 *                                routing key: notify.booking.created / notify.booking.cancelled ...
 *   NotifyProducer ──► study.notify.exchange (topic)
 *                              │  绑定 notify.#
 *                              ▼
 *                       study.notify.queue ──► NotifyConsumer ──► notification 表
 *                              │  消费失败、重试用尽
 *                              ▼  (dead-letter-exchange / dead-letter-routing-key)
 *                       study.notify.dlx (direct) ──► study.notify.dlq（只留存，不消费）
 * </pre>
 *
 * <p>为什么用 topic 交换机：路由键是 {@code notify.<模块>.<动作>} 三段式，
 * 主队列绑定 {@code notify.#} 一次就能收下所有事件；将来把"违约类"单独拆一个队列，
 * 加一条 {@code notify.violation.*} 的绑定即可，生产者一行都不用改。</p>
 *
 * <p>为什么要有死信队列：消费者处理消息时如果数据库正好不可用，消息会重试到次数上限，
 * 仍然失败就转到死信队列留存。没有死信队列的话，这类消息要么在主队列里无限重投把后面的
 * 正常消息全堵住，要么被直接丢弃再也找不回来。</p>
 */
@Configuration
public class RabbitMqConfig {

    // ------------------------------------------------------------------
    // 交换机与队列
    // ------------------------------------------------------------------

    /**
     * 通知主交换机
     * @param durable 持久化：broker 重启后交换机还在，不会出现"消息发不出去因为交换机没了"
     */
    @Bean
    public TopicExchange notifyExchange() {
        return new TopicExchange(NotifyConstants.NOTIFY_EXCHANGE, true, false);
    }

    /**
     * 通知主队列
     * <p>两个死信参数是关键：消息被 reject 且不重回队列时，broker 会把它转到
     * {@code study.notify.dlx} 并以 {@code notify.dead} 为路由键投递，最终落到死信队列。</p>
     */
    @Bean
    public Queue notifyQueue() {
        return QueueBuilder.durable(NotifyConstants.NOTIFY_QUEUE)
                .deadLetterExchange(NotifyConstants.NOTIFY_DLX)
                .deadLetterRoutingKey(NotifyConstants.ROUTING_DLQ)
                .build();
    }

    /** 死信交换机：用 direct 就够了，失败消息只有一个去处 */
    @Bean
    public DirectExchange notifyDlx() {
        return new DirectExchange(NotifyConstants.NOTIFY_DLX, true, false);
    }

    /** 死信队列：故意不写消费者，消息停在这里等人工排查 */
    @Bean
    public Queue notifyDlq() {
        return QueueBuilder.durable(NotifyConstants.NOTIFY_DLQ).build();
    }

    /** 主队列绑定：notify.# 一次覆盖所有 notify 开头的事件键 */
    @Bean
    public Binding notifyBinding(Queue notifyQueue, TopicExchange notifyExchange) {
        return BindingBuilder.bind(notifyQueue).to(notifyExchange).with(NotifyConstants.ROUTING_BINDING);
    }

    /** 死信队列绑定到死信交换机 */
    @Bean
    public Binding notifyDlqBinding(Queue notifyDlq, DirectExchange notifyDlx) {
        return BindingBuilder.bind(notifyDlq).to(notifyDlx).with(NotifyConstants.ROUTING_DLQ);
    }

    // ------------------------------------------------------------------
    // 序列化
    // ------------------------------------------------------------------

    /**
     * JSON 消息转换器
     *
     * <p>声明的这个 bean 会被自动配置自动套到两处：{@code RabbitTemplate}（发送时把对象序列化成
     * JSON）和监听容器工厂（消费时把 JSON 反序列化回 {@link BookingNotifyMessage}）。
     * 两边必须用同一个转换器，否则生产端发的是 JSON、消费端却按 Java 序列化去读，直接报反序列化失败。</p>
     *
     * <p>用 JSON 而不是默认的 Java 序列化：消息在管理台里能直接看懂，
     * 也不会因为类结构稍作调整（比如加一个字段）就整批消息反序列化失败。</p>
     */
    @Bean
    public MessageConverter rabbitMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
